import React, { useState, useEffect, useLayoutEffect, useReducer, useRef } from "react";

import { isSameDay, parseISO, format } from "date-fns";
import { subscribe } from "../../services/socket-io";
import clsx from "clsx";

import {
  Button,
  CircularProgress,
  Divider,
  IconButton,
  makeStyles,
  useMediaQuery,
  useTheme,
} from "@material-ui/core";
import { Ban, Check, CheckCheck, ChevronDown, Clock, Download, Eye } from "lucide-react";

import { i18n } from "../../translate/i18n";
import MarkdownWrapper from "../MarkdownWrapper";
import VcardPreview from "../VcardPreview";
import LocationPreview from "../LocationPreview";
import ModalImageCors from "../ModalImageCors";
import MessageOptionsMenu from "../MessageOptionsMenu";

import api from "../../services/api";
import toastError from "../../errors/toastError";
import Audio from "../Audio";

import downloadDocument from "./downloadDocument";
const useStyles = makeStyles((theme) => ({
  messagesListWrapper: {
    overflow: "hidden",
    position: "relative",
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    minWidth: 0,
  },

  messagesList: {
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    minHeight: 0,
    padding: "12px clamp(8px, 2vw, 24px)",
    backgroundColor: theme.palette.background.default,
    overflowY: "auto",
    // Resizing the modal inspector can move Chromium's anchor in the inert transcript.
    "#root[inert] &": { overflowAnchor: "none" },
    ...theme.scrollbarStyles,
  },

  transcriptLane: {
    display: "flex",
    flexDirection: "column",
    flex: "none",
    width: "100%",
    maxWidth: 1000,
    marginInline: "auto",
  },

  circleLoading: {
    color: theme.palette.primary.main,
    position: "absolute",
    opacity: "70%",
    top: 0,
    left: "50%",
    marginTop: 12,
  },

  messageBubble: {
    "--message-muted": theme.palette.text.secondary,
    boxSizing: "border-box",
    alignSelf: "flex-start",
    marginTop: 2,
    maxWidth: "min(600px, 100%)",
    padding: "8px 10px",
    borderRadius: 8,
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
    fontSize: 13,
    lineHeight: 1.5,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  },

  messageRight: {
    "--message-muted": theme.workspace.outgoingMuted,
    alignSelf: "flex-end",
    backgroundColor: theme.workspace.outgoing,
  },

  reactions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 4,
    marginTop: 4,
  },

  reaction: {
    border: `1px solid ${theme.workspace.controlBorder}`,
    borderRadius: 6,
    paddingInline: 5,
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
  },

  ownReaction: {
    borderColor: theme.palette.primary.main,
    fontWeight: 700,
  },

  reactionStatus: {
    position: "absolute",
    zIndex: 1,
    insetInlineEnd: 12,
    bottom: 12,
    margin: 0,
    padding: "4px 8px",
    borderRadius: 6,
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
  },

  quotedContainer: {
    gridColumn: "1 / -1",
    marginBottom: 4,
    padding: "8px 10px",
    maxWidth: 300,
    backgroundColor: theme.palette.action.hover,
    color: theme.palette.text.secondary,
    borderRadius: 6,
    borderInlineStart: `3px solid ${theme.workspace.controlBorder}`,
  },

  quotedOutgoing: {
    borderInlineStartColor: theme.palette.primary.main,
  },

  messageActionsButton: {
    minWidth: 44,
    minHeight: 44,
    color: "var(--message-muted)",
    "&:focus-visible, &.Mui-focusVisible": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },
  },

  messageContactName: {
    display: "block",
    color: theme.palette.primary.main,
    fontWeight: 600,
  },

  textContentItem: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "end",
    columnGap: 6,
  },

  messageBody: {
    alignSelf: "center",
    minWidth: 0,
    "& a": {
      color: theme.palette.primary.main,
      textDecoration: "underline",
    },
  },

  textContentItemDeleted: {
    fontStyle: "italic",
    color: "var(--message-muted)",
    "& a": { color: "inherit" },
  },

  messageMedia: {
    display: "block",
    objectFit: "cover",
    width: 250,
    maxWidth: "100%",
    aspectRatio: "5 / 4",
    borderRadius: 8,
  },

  messageMeta: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    whiteSpace: "nowrap",
    color: "var(--message-muted)",
    fontSize: 11,
  },

  dailyTimestamp: {
    alignSelf: "center",
    backgroundColor: theme.palette.action.hover,
    color: theme.palette.text.secondary,
    margin: "10px 0",
    padding: "4px 8px",
    fontSize: 11,
    fontWeight: 500,
    borderRadius: 6,
  },

  deletedIcon: {
    verticalAlign: "middle",
    marginInlineEnd: 4,
  },

  readAck: {
    color: theme.palette.primary.main,
  },

  directReadAck: {
    color: theme.workspace.directReadAck,
    strokeWidth: 2.75,
  },

  downloadMedia: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    paddingBlock: 2,
  },
}));

function mergeReactions(message, update) {
  if ((update?.reactionVersion ?? 0) <= (message.reactionVersion ?? 0)) return message;
  return { ...message, reactionVersion: update.reactionVersion, reactions: update.reactions };
}

const reducer = (state, action) => {
  if (action.type === "LOAD_MESSAGES") {
    const { messages, touched, reactionUpdates } = action;
    const newMessages = [];

    messages.forEach((message) => {
      const messageIndex = state.findIndex((m) => m.id === message.id);
      if (messageIndex !== -1) {
        const current = state[messageIndex];
        const row = touched.has(message.id) ? mergeReactions(current, message) : mergeReactions(message, current);
        state[messageIndex] = mergeReactions(row, reactionUpdates.get(message.id));
      } else {
        const update = touched.get(message.id);
        const row = update ? mergeReactions({ ...message, ...update }, message) : message;
        newMessages.push(mergeReactions(row, reactionUpdates.get(message.id)));
      }
    });

    return [...newMessages, ...state];
  }

  if (action.type === "ADD_MESSAGE") {
    const newMessage = action.payload;
    const messageIndex = state.findIndex((m) => m.id === newMessage.id);

    if (messageIndex !== -1) {
      state[messageIndex] = mergeReactions(newMessage, state[messageIndex]);
    } else {
      state.push(newMessage);
    }

    return [...state];
  }

  if (action.type === "UPDATE_MESSAGE") {
    const messageToUpdate = action.payload;
    const messageIndex = state.findIndex((m) => m.id === messageToUpdate.id);

    if (messageIndex !== -1) {
      state[messageIndex] = mergeReactions(messageToUpdate, state[messageIndex]);
    }

    return [...state];
  }

  if (action.type === "UPDATE_REACTIONS") {
    return state.map(message => message.id === action.payload.id ? mergeReactions(message, action.payload) : message);
  }

  if (action.type === "RESET") {
    return [];
  }
};

function measureCompactViewport(scroller, viewport, committed = false) {
  const width = scroller.offsetWidth;
  const height = scroller.clientHeight;
  const max = scroller.scrollHeight - height;
  const top = scroller.scrollTop;
  // Use the live position against the old range: scroll and resize events can arrive in either order.
  if (!committed && width === viewport.width && height < viewport.height && top >= viewport.max - 0.5
    && !scroller.closest("#root[inert]")) {
    scroller.scrollTop = max;
    viewport.top = scroller.scrollTop;
  } else if (committed || (max < viewport.max && top >= max - 0.5)) {
    viewport.top = top;
  }
  Object.assign(viewport, { width, height, max });
}

const MessagesList = ({ ticketId, isGroup: ticketIsGroup, canReact }) => {
  const classes = useStyles();
  const compact = useMediaQuery(useTheme().workspace.compact);

  const [messagesList, dispatch] = useReducer(reducer, []);
  const [transcriptGroup, setTranscriptGroup] = useState(null);
  const isGroup = ticketIsGroup ?? (transcriptGroup?.ticketId === ticketId ? transcriptGroup.isGroup : undefined);
  const [loading, setLoading] = useState(false);
  const scrollerRef = useRef(null);
  const compactViewport = useRef(null);
  const visitRef = useRef(null);
  const scrollIntent = useRef(null);
  const committedMessages = useRef(messagesList);

  const [selectedMessage, setSelectedMessage] = useState({});
  const [reacting, setReacting] = useState(false);
  const currentMessage = messagesList.find(row => row.id === selectedMessage.id) ?? selectedMessage;
  const [anchorEl, setAnchorEl] = useState(null);
  const messageOptionsMenuOpen = Boolean(anchorEl);

  const loadPage = (visit, pageNumber) => {
    const touched = new Map();
    const reactionUpdates = new Map();
    visit.touched = touched;
    visit.reactionUpdates = reactionUpdates;
    setLoading(true);
    visit.timer = setTimeout(async () => {
      try {
        const { data } = await api.get(`/messages/${ticketId}`, { params: { pageNumber } });
        if (visitRef.current !== visit) return;
        const scroller = scrollerRef.current;
        if (pageNumber === 1) {
          setTranscriptGroup({ ticketId, isGroup: data.ticket?.isGroup });
          scrollIntent.current = { bottom: true };
        } else {
          const bounds = scroller.getBoundingClientRect();
          for (const node of scroller.querySelectorAll("[data-message-bubble]")) {
            const { top, bottom } = node.getBoundingClientRect();
            if (bottom > bounds.top && top < bounds.bottom) {
              scrollIntent.current = { node, offset: top - bounds.top };
              break;
            }
          }
        }
        visit.page = pageNumber;
        visit.hasMore = data.hasMore;
        dispatch({ type: "LOAD_MESSAGES", messages: data.messages, touched, reactionUpdates });
      } catch (err) {
        if (visitRef.current === visit) {
          if (pageNumber === 1) visit.initialPageFailed = true;
          toastError(err);
        }
      } finally {
        if (visitRef.current === visit) {
          visit.touched = null;
          visit.reactionUpdates = null;
          setLoading(false);
        }
      }
    }, 500);
  };

  useLayoutEffect(() => {
    const visit = { page: 0, hasMore: false };
    visitRef.current = visit;
    scrollIntent.current = null;
    setTranscriptGroup(null);
    setAnchorEl(null);
    setReacting(false);
    dispatch({ type: "RESET" });
    loadPage(visit, 1);
    return () => {
      visitRef.current = null;
      clearTimeout(visit.timer);
    };
  }, [ticketId]);

  useLayoutEffect(() => {
    committedMessages.current = messagesList;
    const intent = scrollIntent.current;
    scrollIntent.current = null;
    if (!intent) return;
    const scroller = scrollerRef.current;
    if (intent.bottom) {
      scroller.scrollTop = scroller.scrollHeight;
    } else if (scroller.contains(intent.node)) {
      scroller.scrollTop += intent.node.getBoundingClientRect().top - scroller.getBoundingClientRect().top - intent.offset;
    }
    if (compactViewport.current) measureCompactViewport(scroller, compactViewport.current, true);
  }, [messagesList]);

  useLayoutEffect(() => {
    if (!compact) return;
    const scroller = scrollerRef.current;
    const viewport = compactViewport.current = { top: scroller.scrollTop };
    measureCompactViewport(scroller, viewport);
    const observer = new ResizeObserver(() => measureCompactViewport(scroller, viewport));
    observer.observe(scroller);
    observer.observe(scroller.firstElementChild);
    return () => {
      observer.disconnect();
      compactViewport.current = null;
    };
  }, [compact]);

  useEffect(() => {
    const visit = visitRef.current;
    return subscribe({
      appMessage(data) {
        if (visitRef.current !== visit) return;
        const { message, action, reactionsOnly } = data;
        if (action !== "create" && action !== "update") return;
        if (reactionsOnly) {
          applyReactions(visit, message);
          return;
        }
        const previous = visit.touched?.get(message.id);
        visit.touched?.set(message.id, mergeReactions(message, previous));
        if (action === "create") {
          const scroller = scrollerRef.current;
          const isNew = !committedMessages.current.some(row => row.id === message.id);
          if (isNew && (message.fromMe || scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 50)) {
            scrollIntent.current = { bottom: true };
          }
        }
        dispatch({ type: action === "create" ? "ADD_MESSAGE" : "UPDATE_MESSAGE", payload: message });
      },
    }, ticketId);
  }, [ticketId]);

  const visit = visitRef.current;
  const canRead = Boolean(visit?.page || visit?.initialPageFailed);
  useEffect(() => {
    const sendReadReceipts = async () => {
      try {
        await api.post(`/messages/${ticketId}/read`);
      } catch (err) {
        console.error("Failed to send read receipts:", err);
      }
    };

    if (visitRef.current === visit && canRead && messagesList.length > 0) {
      sendReadReceipts();
    }
  }, [ticketId, messagesList.length, visit, canRead]);

  const handleScroll = (event) => {
    const scroller = event.currentTarget;
    const viewport = compactViewport.current;
    if (viewport) {
      measureCompactViewport(scroller, viewport);
      const top = scroller.scrollTop;
      const towardHistory = top < viewport.top;
      viewport.top = top;
      if (!towardHistory) return;
    }
    const visit = visitRef.current;
    if (visit?.hasMore && !visit.touched && scroller.scrollTop < 50) {
      loadPage(visit, visit.page + 1);
    }
  };

  const handleOpenMessageOptionsMenu = (e, message) => {
    setAnchorEl(e.currentTarget);
    setSelectedMessage(message);
  };

  const handleCloseMessageOptionsMenu = (e) => {
    setAnchorEl(null);
  };

  function applyReactions(visit, update) {
    if (String(update.ticketId) !== ticketId) return;
    const pending = visit.reactionUpdates;
    if (pending && (pending.get(update.id)?.reactionVersion ?? 0) < update.reactionVersion) pending.set(update.id, update);
    dispatch({ type: "UPDATE_REACTIONS", payload: update });
  }

  const handleReact = async emoji => {
    const visit = visitRef.current;
    if (!visit || !canReact || visit.reacting) return;
    visit.reacting = true;
    setReacting(true);
    setAnchorEl(null);
    try {
      const { data } = await api.put(`/messages/${encodeURIComponent(currentMessage.id)}/reaction`, { emoji });
      if (visitRef.current === visit) applyReactions(visit, data);
    } catch (err) {
      if (visitRef.current === visit) toastError(err);
    } finally {
      if (visitRef.current === visit) {
        visit.reacting = false;
        setReacting(false);
      }
    }
  };

  const checkMessageMedia = (message) => {
    if (message.mediaType === "location" && message.body.split('|').length >= 2) {
      let locationParts = message.body.split('|')
      let imageLocation = locationParts[0]
      let linkLocation = locationParts[1]

      let descriptionLocation = null

      if (locationParts.length > 2)
        descriptionLocation = message.body.split('|')[2]

      return <LocationPreview image={imageLocation} link={linkLocation} description={descriptionLocation} />
    }
    else if (message.mediaType === "vcard") {
      //console.log("vcard")
      //console.log(message)
      let array = message.body.split("\n");
      let obj = [];
      let contact = "";
      for (let index = 0; index < array.length; index++) {
        const v = array[index];
        let values = v.split(":");
        for (let ind = 0; ind < values.length; ind++) {
          if (values[ind].indexOf("+") !== -1) {
            obj.push({ number: values[ind] });
          }
          if (values[ind].indexOf("FN") !== -1) {
            contact = values[ind + 1];
          }
        }
      }
      return <VcardPreview contact={contact} numbers={obj[0]?.number} />
    }
    /*else if (message.mediaType === "multi_vcard") {
      console.log("multi_vcard")
      console.log(message)
    	
      if(message.body !== null && message.body !== "") {
        let newBody = JSON.parse(message.body)
        return (
          <>
            {
            newBody.map(v => (
              <VcardPreview contact={v.name} numbers={v.number} />
            ))
            }
          </>
        )
      } else return (<></>)
    }*/
    else if ( /^.*\.(jpe?g|png|gif)?$/i.exec(message.mediaUrl) && message.mediaType === "image") {
      return <ModalImageCors imageUrl={message.mediaUrl} />;
    } else if (message.mediaType === "audio") {
      return <Audio url={message.mediaUrl} />
    } else if (message.mediaType === "video") {
      return (
        <video
          className={classes.messageMedia}
          src={message.mediaUrl}
          controls
        />
      );
    } else {
      return (
        <>
          <div className={classes.downloadMedia}>
            <Button
              startIcon={<Download size={16} aria-hidden="true" />}
              color="primary"
              variant="outlined"
              onClick={async () => {
                try {
                  await downloadDocument(message);
                } catch (err) {
                  toastError(err);
                }
              }}
            >
              {i18n.t("messagesList.media.download")}
            </Button>
          </div>
          <Divider />
        </>
      );
    }
  };

  const renderMessageAck = ({ ack }) => {
    let Icon;
    let status;
    switch (ack) {
      case 0:
        Icon = Clock;
        status = "pending";
        break;
      case 1:
        Icon = Check;
        status = "sent";
        break;
      case 2:
        Icon = CheckCheck;
        status = "acknowledged";
        break;
      case 3:
      case 4:
        Icon = isGroup === false ? CheckCheck : Eye;
        status = "read";
        break;
      default:
        return null;
    }
    return (
      <Icon
        size={15}
        strokeWidth={1.75}
        role="img"
        aria-label={i18n.t(`messagesList.ack.${status}`)}
        className={status === "read" ? (isGroup === false ? classes.directReadAck : classes.readAck) : undefined}
      />
    );
  };

  const renderDailyTimestamps = (message, index) => {
    if (index === 0) {
      return (
        <time
          className={classes.dailyTimestamp}
          dateTime={format(parseISO(message.createdAt), "yyyy-MM-dd")}
          key={`timestamp-${message.id}`}
        >
          {format(parseISO(message.createdAt), "dd/MM/yyyy")}
        </time>
      );
    }
    if (index < messagesList.length - 1) {
      let messageDay = parseISO(messagesList[index].createdAt);
      let previousMessageDay = parseISO(messagesList[index - 1].createdAt);

      if (!isSameDay(messageDay, previousMessageDay)) {
        return (
          <time
            className={classes.dailyTimestamp}
            dateTime={format(messageDay, "yyyy-MM-dd")}
            key={`timestamp-${message.id}`}
          >
            {format(messageDay, "dd/MM/yyyy")}
          </time>
        );
      }
    }
  };

  const renderMessageDivider = (message, index) => {
    if (index < messagesList.length && index > 0) {
      let messageUser = messagesList[index].fromMe;
      let previousMessageUser = messagesList[index - 1].fromMe;

      if (messageUser !== previousMessageUser) {
        return (
          <span style={{ marginTop: 4 }} key={`divider-${message.id}`}></span>
        );
      }
    }
  };

  const renderQuotedMessage = (message) => {
    return (
      <div
        className={clsx(classes.quotedContainer, {
          [classes.quotedOutgoing]: message.quotedMsg?.fromMe,
        })}
      >
        {!message.quotedMsg?.fromMe && (
          <span className={classes.messageContactName}>
            {message.quotedMsg?.contact?.name}
          </span>
        )}
        {message.quotedMsg?.body}
      </div>
    );
  };

  const renderMessageMeta = (message) => (
    <div className={classes.messageMeta}>
      <time dateTime={message.createdAt}>
        {format(parseISO(message.createdAt), "HH:mm")}
      </time>
      {message.fromMe && renderMessageAck(message)}
      <IconButton
        size="small"
        aria-label={i18n.t("messageOptionsMenu.options")}
        aria-haspopup="menu"
        aria-expanded={messageOptionsMenuOpen && selectedMessage.id === message.id}
        disabled={message.isDeleted}
        className={classes.messageActionsButton}
        onClick={(e) => handleOpenMessageOptionsMenu(e, message)}
      >
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
      </IconButton>
    </div>
  );

  const renderMessages = () => messagesList.map((message, index) => (
    <React.Fragment key={message.id}>
      {renderDailyTimestamps(message, index)}
      {renderMessageDivider(message, index)}
      <div
        data-message-bubble
        className={clsx(classes.messageBubble, { [classes.messageRight]: message.fromMe })}
      >
        {!message.fromMe && isGroup && (
          <span className={classes.messageContactName}>
            {message.contact?.name}
          </span>
        )}
        {(message.mediaUrl || message.mediaType === "location" || message.mediaType === "vcard") &&
          checkMessageMedia(message)}
        <div className={classes.textContentItem}>
          {message.quotedMsg && renderQuotedMessage(message)}
          <div className={clsx(classes.messageBody, {
            [classes.textContentItemDeleted]: message.isDeleted,
          })}>
            {message.isDeleted && (
              <Ban size={16} className={classes.deletedIcon} aria-hidden="true" />
            )}
            <MarkdownWrapper>{message.body}</MarkdownWrapper>
          </div>
          {renderMessageMeta(message)}
        </div>
        {!message.isDeleted && !!message.reactions?.length && (
          <div className={classes.reactions} data-message-reactions>
            {message.reactions.map(({ emoji, count, fromMe }) => (
              <span key={emoji} className={clsx(classes.reaction, { [classes.ownReaction]: fromMe })}>
                {emoji} {count}{fromMe && ` · ${i18n.t("messageOptionsMenu.ownReaction")}`}
              </span>
            ))}
          </div>
        )}
      </div>
    </React.Fragment>
  ));

  return (
    <div className={classes.messagesListWrapper}>
      {reacting && <p className={classes.reactionStatus} role="status">{i18n.t("messageOptionsMenu.sendingReaction")}</p>}
      <MessageOptionsMenu
        message={messageOptionsMenuOpen ? currentMessage : selectedMessage}
        canReact={canReact && currentMessage.canReact && !currentMessage.isDeleted}
        reacting={reacting}
        onReact={handleReact}
        anchorEl={anchorEl}
        menuOpen={messageOptionsMenuOpen}
        handleClose={handleCloseMessageOptionsMenu}
      />
      <div
        id="messagesList"
        ref={scrollerRef}
        className={classes.messagesList}
        onScroll={handleScroll}
      >
        <div data-transcript-lane className={classes.transcriptLane}>
          {renderMessages()}
        </div>
      </div>
      {loading && (
        <div>
          <CircularProgress className={classes.circleLoading} />
        </div>
      )}
    </div>
  );
};

export default MessagesList;
