import React, { useState, useEffect, useLayoutEffect, useContext, useRef } from "react";
import "emoji-mart/css/emoji-mart.css";
import { useParams } from "react-router-dom";
import { Picker } from "emoji-mart";
import MicRecorder from "mic-recorder-to-mp3";
import { toast } from "react-toastify";

import { makeStyles, useTheme } from "@material-ui/core/styles";
import { Button, ClickAwayListener, CircularProgress, IconButton, InputBase, Menu, MenuItem, Paper } from "@material-ui/core";
import { Ellipsis, MessageSquareText, Mic, Paperclip, PenLine, Reply, SendHorizontal, Smile, X } from "lucide-react";

import { i18n } from "../../translate/i18n";
import api from "../../services/api";
import RecordingTimer from "./RecordingTimer";
import { ReplyMessageContext } from "../../context/ReplyingMessage/ReplyingMessageContext";
import { AuthContext } from "../../context/Auth/AuthContext";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import useNoticePopover from "../../hooks/useNoticePopover";
import toastError from "../../errors/toastError";

const useStyles = makeStyles((theme) => ({
  strip: {
    flex: "none",
    position: "relative",
    padding: "4px clamp(8px, 2vw, 24px) 6px",
    paddingInlineEnd: "calc(clamp(8px, 2vw, 24px) + 6px)",
    borderTop: `1px solid ${theme.palette.divider}`,
    containerType: "inline-size",
  },
  frame: {
    position: "relative",
    width: "100%",
    maxWidth: 1000,
    marginInline: "auto",
    padding: 3,
    border: `1px solid ${theme.workspace.controlBorder}`,
    borderRadius: theme.shape.borderRadius,
    "&:focus-within": { borderColor: theme.palette.primary.main },
  },
  editor: {
    display: "flex",
    padding: "0 5px",
    lineHeight: 1.5,
    "& textarea": { ...theme.scrollbarStyles, overflowWrap: "anywhere", outlineOffset: 0 },
    "& textarea::placeholder": { opacity: 1, color: theme.palette.text.secondary },
  },
  toolbar: { display: "flex", alignItems: "center", gap: 2 },
  wideTools: { display: "flex", alignItems: "center", gap: 2 },
  control: {
    flexShrink: 0,
    width: 36,
    height: 36,
    borderRadius: theme.shape.borderRadius,
    color: theme.palette.text.secondary,
  },
  overflow: { display: "none" },
  sign: {
    color: theme.palette.text.secondary,
    minWidth: 0,
    paddingInline: 8,
    whiteSpace: "nowrap",
    transitionProperty: "box-shadow, border-color",
    "&[aria-pressed=true]": { color: theme.palette.primary.main, backgroundColor: theme.palette.action.hover },
  },
  primary: { marginInlineStart: "auto", minWidth: 36, whiteSpace: "nowrap" },
  preview: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    paddingInlineStart: 7,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: theme.palette.action.hover,
    "& > svg": { flexShrink: 0, color: theme.palette.text.secondary },
  },
  quote: { borderInlineStart: `3px solid ${theme.palette.primary.main}`, marginBottom: 2 },
  previewText: { flex: 1, minWidth: 0, fontSize: 13 },
  line: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  sender: { fontWeight: 600 },
  recorder: { display: "flex", gap: 2, alignItems: "center", marginInlineStart: "auto", fontVariantNumeric: "tabular-nums" },
  cancelRecording: { color: theme.workspace.error },
  popup: { position: "absolute", zIndex: 2, bottom: "calc(100% + 4px)", insetInlineStart: 0, maxWidth: "100%" },
  emoji: {
    "& .emoji-mart": {
      maxWidth: "100%",
      fontFamily: "inherit",
      background: theme.palette.background.paper,
      color: theme.palette.text.primary,
      borderColor: theme.workspace.controlBorder,
    },
    "& .emoji-mart-scroll": { height: "clamp(64px, 27vh, 220px)", ...theme.scrollbarStyles },
    "& .emoji-mart-category-label span": { background: theme.palette.background.paper, color: theme.palette.text.primary },
    "& .emoji-mart-search input": { background: theme.palette.background.paper, color: theme.palette.text.primary, borderColor: theme.workspace.controlBorder },
    "& .emoji-mart-anchor, & .emoji-mart-search-icon": { color: theme.palette.text.secondary },
    "& button:focus-visible, & input:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  },
  answers: {
    margin: 0,
    width: "100%",
    maxHeight: "min(180px, 30vh)",
    overflowY: "auto",
    padding: 3,
    listStyle: "none",
    background: theme.palette.background.paper,
    border: `1px solid ${theme.workspace.controlBorder}`,
    borderRadius: theme.shape.borderRadius,
    "& .MuiButton-root": { width: "100%", justifyContent: "flex-start", textAlign: "start" },
  },
  menuItem: { gap: 8 },
  "@container (max-width: 380px)": {
    wideTools: { display: "none" },
    overflow: { display: "inline-flex" },
    control: { width: 44, height: 44 },
    primary: { minWidth: 44, minHeight: 44 },
  },
}));

const label = (key) => i18n.t(`messagesInput.${key}`);

const MessageInput = ({ ticketStatus, contact }) => {
  const classes = useStyles();
  const theme = useTheme();
  const { ticketId } = useParams();

  const [medias, setMedias] = useState([]);
  const [inputMessage, setInputMessage] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voice, setVoice] = useState(null);
  const recorder = useRef(null);
  const pending = useRef(null);
  const [quickAnswers, setQuickAnswer] = useState([]);
  const [typeBar, setTypeBar] = useState(false);
  const inputRef = useRef();
  const fileRef = useRef(null);
  const stripRef = useRef(null);
  const emojiButton = useRef(null);
  const overflowButton = useRef(null);
  const emojiPanel = useRef(null);
  const signButton = useRef(null);
  const focusWideToolbar = useRef(false);
  const focusedTicket = useRef(null);
  const quickRequest = useRef(0);
  const restoreEditor = useRef(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const noticeMenu = useNoticePopover();
  const { setReplyingMessage, replyingMessage } =
    useContext(ReplyMessageContext);
  const { user } = useContext(AuthContext);

  const [signMessage, setSignMessage] = useLocalStorage("signOption", true);

  const staged = medias.length > 0;
  const canSend = ticketStatus === "open";
  const canSendRef = useRef(canSend);
  useLayoutEffect(() => {
    canSendRef.current = canSend;
    if (canSend) return;
    if (pending.current?.startingRecording) {
      pending.current = null;
      setLoading(false);
    }
    if (recorder.current) {
      recorder.current.stop();
      recorder.current = null;
      setRecording(false);
    }
  }, [canSend]);
  const disabled = loading || recording || Boolean(voice) || !canSend;
  const focusEditor = () => inputRef.current?.focus({ preventScroll: true });

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, [replyingMessage]);

  useEffect(() => {
    if (!staged && !disabled && (restoreEditor.current || focusedTicket.current !== ticketId)) {
      restoreEditor.current = false;
      focusedTicket.current = ticketId;
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [staged, disabled, ticketId]);

  useEffect(() => {
    if (showEmoji && !anchorEl) emojiPanel.current?.querySelector("input")?.focus({ preventScroll: true });
  }, [showEmoji, anchorEl]);

  useEffect(() => {
    if (!anchorEl) return;
    const observer = new ResizeObserver(() => {
      if (anchorEl.offsetWidth) return;
      focusWideToolbar.current = true;
      setAnchorEl(null);
    });
    observer.observe(stripRef.current);
    return () => observer.disconnect();
  }, [anchorEl]);

  useLayoutEffect(() => {
    setInputMessage("");
    setShowEmoji(false);
    setMedias([]);
    setVoice(null);
    setLoading(false);
    setRecording(false);
    setTypeBar(false);
    setAnchorEl(null);
    setReplyingMessage(null);
    return () => {
      pending.current = null;
      recorder.current?.stop();
      recorder.current = null;
      quickRequest.current++;
      focusWideToolbar.current = false;
      restoreEditor.current = false;
    };
  }, [ticketId, setReplyingMessage]);

  const handleChangeInput = (e) => {
    setInputMessage(e.target.value);
    handleLoadQuickAnswer(e.target.value);
  };

  const handleQuickAnswersClick = (value) => {
    setInputMessage(value.replace(/{name}/g, contact?.name || ""));
    closeQuickAnswers();
    focusEditor();
  };

  const handleAddEmoji = (e) => {
    let emoji = e.native;
    setInputMessage((prevState) => prevState + emoji);
    focusEditor();
  };

  const handleChangeMedias = (e) => {
    if (disabled || pending.current || !e.target.files?.length) return;

    const selectedMedias = Array.from(e.target.files);
    setMedias(selectedMedias);
    restoreEditor.current = true;
  };

  const handleInputPaste = (e) => {
    if (!disabled && !pending.current && e.clipboardData.files[0]) {
      setMedias([e.clipboardData.files[0]]);
      restoreEditor.current = true;
    }
  };

  const beginAction = (startingRecording = false) => {
    if (!canSend || pending.current) return;
    const action = { startingRecording };
    pending.current = action;
    restoreEditor.current = true;
    setLoading(true);
    return action;
  };

  const submit = async (payload, onSuccess, action = beginAction()) => {
    if (!action) return;
    try {
      await api.post(`/messages/${ticketId}`, payload);
      if (pending.current === action) onSuccess();
    } catch (err) {
      if (pending.current !== action) return;
      const sendError = err.response?.data?.error === "ERR_SENDING_WAPP_MSG";
      if (sendError) {
        toast.error(`${i18n.t("backendErrors.ERR_SENDING_WAPP_MSG")} ${label("deliveryUnknown")}`);
      } else if (!err.response || err.response.status === 408 || err.response.status >= 500) {
        toast.error(label("deliveryUnknown"));
      } else {
        toastError(err);
      }
    } finally {
      if (pending.current === action) {
        pending.current = null;
        setLoading(false);
      }
    }
  };

  const handleUploadMedia = () => {
    const formData = new FormData();
    formData.append("fromMe", true);
    medias.forEach((media) => {
      formData.append("medias", media);
      formData.append("body", media.name);
    });
    submit(formData, () => setMedias([]));
  };

  const handleSendMessage = () => {
    if (!inputMessage.trim() || disabled || staged) return;
    closeQuickAnswers();
    const message = {
      read: 1,
      fromMe: true,
      mediaUrl: "",
      body: signMessage
        ? `*${user?.name}:*\n${inputMessage.trim()}`
        : inputMessage.trim(),
      quotedMsg: replyingMessage,
    };
    submit(message, () => {
      setInputMessage(draft => draft === inputMessage ? "" : draft);
      setReplyingMessage(quote => quote === replyingMessage ? null : quote);
      setShowEmoji(false);
    });
  };

  const handleStartRecording = async () => {
    const action = beginAction(true);
    if (!action) return;
    const mic = new MicRecorder({ bitRate: 128 });
    try {
      await mic.start();
      if (pending.current !== action || !canSendRef.current) {
        mic.stop();
        return;
      }
      recorder.current = mic;
      setRecording(true);
    } catch (err) {
      mic.activeStream?.getAudioTracks().forEach(track => track.stop());
      if (mic.context?.state !== "closed") void mic.context?.close();
      if (pending.current === action) toastError(err);
    } finally {
      if (pending.current === action) {
        pending.current = null;
        setLoading(false);
      }
    }
  };

  const closeQuickAnswers = () => {
    quickRequest.current++;
    setTypeBar(false);
  };

  const handleLoadQuickAnswer = async (value, searchParam = inputMessage.substring(1)) => {
    if (!value.startsWith("/")) {
      closeQuickAnswers();
      return;
    }
    const request = ++quickRequest.current;
    try {
      const { data } = await api.get("/quickAnswers/", { params: { searchParam } });
      if (request !== quickRequest.current) return;
      setQuickAnswer(data.quickAnswers);
      setTypeBar(data.quickAnswers.length > 0);
      if (data.quickAnswers.length) setShowEmoji(false);
    } catch (err) {
      if (request === quickRequest.current) setTypeBar(false);
    }
  };

  const handleUploadAudio = async () => {
    const action = beginAction();
    if (!action) return;
    let draft = voice;
    if (!draft) {
      const mic = recorder.current;
      recorder.current = null;
      try {
        const [, blob] = await mic.stop().getMp3();
        if (blob.size >= 10000) draft = new File([blob], `${new Date().getTime()}.mp3`, { type: blob.type });
        else if (pending.current === action) toast.error(label("recordingTooShort"));
      } catch (err) {
        if (pending.current === action) toastError(err);
      }
      if (pending.current !== action) return;
      setRecording(false);
      if (draft) setVoice(draft);
      if (!draft || !canSendRef.current) {
        pending.current = null;
        setLoading(false);
        return;
      }
    }
    const formData = new FormData();
    formData.append("medias", draft);
    formData.append("body", draft.name);
    formData.append("fromMe", true);
    submit(formData, () => setVoice(null), action);
  };

  const handleCancelAudio = () => {
    recorder.current?.stop();
    recorder.current = null;
    setRecording(false);
    setVoice(null);
  };

  const signText = label(signMessage ? "signOn" : "signOff");
  const chooseEmoji = () => { closeQuickAnswers(); setShowEmoji(open => !open); };
  const chooseFile = () => fileRef.current.click();
  const chooseAnswer = () => {
    setShowEmoji(false);
    if (typeBar) closeQuickAnswers();
    else handleLoadQuickAnswer("/", inputMessage.startsWith("/") ? inputMessage.substring(1) : "");
  };
  const closeMenu = () => setAnchorEl(null);
  const afterMenuClose = () => {
    if (focusWideToolbar.current) {
      focusWideToolbar.current = false;
      const trigger = overflowButton.current?.offsetWidth ? overflowButton.current : disabled ? signButton.current : emojiButton.current;
      trigger?.focus({ preventScroll: true });
    } else if (showEmoji) {
      emojiPanel.current?.querySelector("input")?.focus({ preventScroll: true });
    }
  };
  const menuAction = (action) => () => { closeMenu(); action(); };
  const onEscape = (event) => {
    if (event.key !== "Escape" || (!showEmoji && !typeBar)) return;
    event.stopPropagation();
    if (showEmoji) {
      setShowEmoji(false);
      const trigger = emojiButton.current;
      (trigger?.offsetWidth ? trigger : overflowButton.current)?.focus();
    } else {
      closeQuickAnswers();
      focusEditor();
    }
  };
  const iconButton = (key, Icon, onClick, options = {}) => (
    <IconButton type="button" className={classes.control} aria-label={label(key)} title={label(key)} onClick={onClick} {...options}>
      <Icon size={18} aria-hidden="true" />
    </IconButton>
  );
  const sendButton = (key, onClick) => (
    <Button type="button" variant="contained" color="primary" size="small" className={classes.primary}
      aria-label={label(key)} title={label(key)} onClick={onClick} disabled={loading || !canSend}>
      {loading ? <CircularProgress size={16} color="inherit" aria-label={label("sending")} />
        : <SendHorizontal size={18} aria-hidden="true" />}
    </Button>
  );

  return (
    <Paper ref={stripRef} square elevation={0} className={classes.strip}>
      <ClickAwayListener onClickAway={() => setShowEmoji(false)}>
        <div className={classes.frame} data-composer-frame onKeyDown={onEscape}>
          <input hidden multiple type="file" ref={fileRef} disabled={disabled || staged}
            onChange={(event) => { handleChangeMedias(event); event.target.value = ""; }} />
          {staged && (
            <div className={classes.preview}>
              <Paperclip size={16} aria-hidden="true" />
              <span className={`${classes.previewText} ${classes.line}`} title={medias[0]?.name}>{medias[0]?.name}</span>
              {iconButton("cancelAttachment", X, () => setMedias([]), { disabled: loading })}
              {sendButton("sendAttachment", handleUploadMedia)}
            </div>
          )}
          <div hidden={staged}>
            {replyingMessage && (
              <div className={`${classes.preview} ${classes.quote}`}>
                <Reply size={16} aria-hidden="true" />
                <div className={classes.previewText}>
                  {!replyingMessage.fromMe && replyingMessage.contact?.name && (
                    <div className={`${classes.line} ${classes.sender}`}>{replyingMessage.contact.name}</div>
                  )}
                  <div className={classes.line} title={replyingMessage.body}>{replyingMessage.body}</div>
                </div>
                {iconButton("cancelReply", X, () => setReplyingMessage(null), { disabled: loading || ticketStatus !== "open" })}
              </div>
            )}
            <InputBase
              inputRef={inputRef}
              className={classes.editor}
              placeholder={label(ticketStatus === "open" ? "placeholderOpen" : "placeholderClosed")}
              inputProps={{ "aria-label": label("editor"), "aria-controls": typeBar && !disabled ? "composer-answers" : undefined }}
              multiline
              maxRows={5}
              value={inputMessage}
              onChange={handleChangeInput}
              disabled={disabled}
              onPaste={(event) => { if (ticketStatus === "open") handleInputPaste(event); }}
              onKeyPress={(event) => {
                if (!event.shiftKey && event.key === "Enter" && inputMessage.trim()) {
                  event.preventDefault();
                  handleSendMessage();
                }
              }}
            />
            {typeBar && !disabled && (
              <ul id="composer-answers" className={`${classes.popup} ${classes.answers}`} aria-label={label("quickAnswers")}>
                {quickAnswers.map((value, index) => (
                  <li key={index}>
                    <Button onClick={() => handleQuickAnswersClick(value.message)}>{`${value.shortcut} - ${value.message.replace(/{name}/g, contact?.name || "")}`}</Button>
                  </li>
                ))}
              </ul>
            )}
            <div className={classes.toolbar}>
              <div className={classes.wideTools}>
                {iconButton("emoji", Smile, chooseEmoji, { disabled, ref: emojiButton, "aria-expanded": showEmoji, "aria-controls": showEmoji ? "composer-emoji" : undefined })}
                {iconButton("attach", Paperclip, chooseFile, { disabled })}
                {iconButton("quickAnswers", MessageSquareText, chooseAnswer, { disabled, "aria-expanded": typeBar && !disabled, "aria-controls": typeBar && !disabled ? "composer-answers" : undefined })}
                <Button ref={signButton} className={classes.sign} startIcon={<PenLine size={16} aria-hidden="true" />}
                  aria-label={label("signMessage")} aria-pressed={signMessage} onClick={() => setSignMessage(!signMessage)}>{signText}</Button>
              </div>
              {iconButton("actions", Ellipsis, (event) => setAnchorEl(event.currentTarget), {
                id: "composer-actions-trigger", ref: overflowButton, className: `${classes.control} ${classes.overflow}`,
                "aria-haspopup": "menu", "aria-expanded": Boolean(anchorEl), "aria-controls": anchorEl ? "composer-actions" : undefined,
              })}
              <Menu {...noticeMenu} anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={closeMenu} getContentAnchorEl={null} transitionDuration={0}
                anchorOrigin={{ vertical: "top", horizontal: "left" }} transformOrigin={{ vertical: "bottom", horizontal: "left" }}
                TransitionProps={{ onExited: afterMenuClose }}
                MenuListProps={{ id: "composer-actions", "aria-labelledby": "composer-actions-trigger" }}>
                <MenuItem className={classes.menuItem} disabled={disabled} onClick={menuAction(chooseEmoji)}><Smile size={18} aria-hidden="true" />{label("emoji")}</MenuItem>
                <MenuItem className={classes.menuItem} disabled={disabled} onClick={menuAction(chooseFile)}><Paperclip size={18} aria-hidden="true" />{label("attach")}</MenuItem>
                <MenuItem className={classes.menuItem} disabled={disabled} onClick={menuAction(chooseAnswer)}><MessageSquareText size={18} aria-hidden="true" />{label("quickAnswers")}</MenuItem>
                <MenuItem className={classes.menuItem} role="menuitemcheckbox" aria-checked={signMessage} onClick={menuAction(() => setSignMessage(!signMessage))}><PenLine size={18} aria-hidden="true" />{signText}</MenuItem>
              </Menu>
              {inputMessage ? sendButton("send", handleSendMessage)
                : recording || voice ? (
                  <div className={classes.recorder}>
                    {iconButton("cancelRecording", X, handleCancelAudio, { disabled: loading, className: `${classes.control} ${classes.cancelRecording}` })}
                    {!loading && (voice ? label("recordingReady") : <RecordingTimer />)}
                    {sendButton("sendRecording", handleUploadAudio)}
                  </div>
                ) : iconButton("record", Mic, handleStartRecording, { disabled, className: `${classes.control} ${classes.primary}` })}
            </div>
            {showEmoji && !disabled && (
              <div id="composer-emoji" ref={emojiPanel} className={`${classes.popup} ${classes.emoji}`}>
                <Picker native perLine={8} showPreview={false} showSkinTones={false}
                  title={i18n.t("emojiPicker.title")} i18n={i18n.t("emojiPicker", { returnObjects: true })}
                  theme={theme.palette.type} color={theme.palette.primary.main} onSelect={handleAddEmoji} />
              </div>
            )}
          </div>
        </div>
      </ClickAwayListener>
    </Paper>
  );
};

export default MessageInput;
