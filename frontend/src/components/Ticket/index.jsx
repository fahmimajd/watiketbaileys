import React, { useContext, useState, useEffect, useLayoutEffect, useRef } from "react";
import { AuthContext } from "../../context/Auth/AuthContext";
import { useParams, useHistory } from "react-router-dom";

import { toast } from "react-toastify";
import { subscribe } from "../../services/socket-io";

import { Paper, makeStyles } from "@material-ui/core";

import ContactDrawer from "../ContactDrawer";
import MessageInput from "../MessageInput/";
import TicketHeader from "../TicketHeader";
import TicketInfo from "../TicketInfo";
import TicketActionButtons from "../TicketActionButtons";
import MessagesList from "../MessagesList";
import api from "../../services/api";
import { ReplyMessageProvider } from "../../context/ReplyingMessage/ReplyingMessageContext";
import toastError from "../../errors/toastError";
import { i18n } from "../../translate/i18n";

const useStyles = makeStyles(() => ({
  root: {
    display: "flex",
    height: "100%",
    position: "relative",
    overflow: "hidden",
    isolation: "isolate",
  },
  mainWrapper: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
}));

const Ticket = () => {
  const { user } = useContext(AuthContext);
  const { ticketId } = useParams();
  const history = useHistory();
  const classes = useStyles();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [contact, setContact] = useState({});
  const [ticket, setTicket] = useState({});
  const inspectorTrigger = useRef(null);
  const inspectorTriggerAction = useRef(null);
  const restoreInspectorFocus = useRef(null);
  const visitRef = useRef(null);

  useEffect(() => {
    if (drawerOpen || restoreInspectorFocus.current === null) return;
    const frame = requestAnimationFrame(() => {
      if (restoreInspectorFocus.current) inspectorTriggerAction.current?.focusVisible();
      else inspectorTrigger.current?.focus();
      restoreInspectorFocus.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [drawerOpen]);

  useLayoutEffect(() => {
    const visit = { loaded: false };
    visitRef.current = visit;
    setLoading(true);
    setUpdatingStatus(false);
    const delayDebounceFn = setTimeout(() => {
      const fetchTicket = async () => {
        try {
          const { data } = await api.get("/tickets/" + ticketId);
          if (visitRef.current !== visit) return;
          const current = visit.update ?? data;
          delete visit.update;
          visit.loaded = true;

          setContact(current.contact);
          setTicket(current);
          setLoading(false);
        } catch (err) {
          if (visitRef.current !== visit) return;
          setLoading(false);
          toastError(err);
        }
      };
      fetchTicket();
    }, 500);
    return () => {
      visitRef.current = null;
      clearTimeout(delayDebounceFn);
    };
  }, [ticketId, history]);

  useEffect(() => {
    const visit = visitRef.current;
    return subscribe({
      ticket(data) {
        if (visitRef.current !== visit) return;
        if (data.action === "update" && String(data.ticket.id) === ticketId) {
          visit.update = data.ticket;
          if (visit.loaded) setTicket(data.ticket);
        }

        if (data.action === "delete" || (data.action === "remove" && String(data.ticketId) === ticketId)) {
          if (data.action === "delete") toast.success(i18n.t("tickets.toasts.deleteSuccess"));
          history.push("/tickets");
        }
      },
      contact(data) {
        if (visitRef.current === visit && data.action === "update" && visit.loaded) {
          setContact((prevState) => {
            if (prevState.id === data.contact?.id) {
              return { ...prevState, ...data.contact };
            }
            return prevState;
          });
        }
      },
    }, ticketId);
  }, [ticketId, history]);

  const ticketLoaded = !loading && visitRef.current?.loaded && String(ticket.id) === ticketId;
  const updateTicketStatus = async (status, userId) => {
    const visit = visitRef.current;
    const previousUpdate = visit.update;
    setUpdatingStatus(true);
    try {
      const { data } = await api.put(`/tickets/${ticketId}`, { status, userId });
      if (visitRef.current !== visit) return;
      setUpdatingStatus(false);
      if (status === "closed" && data.id === ticket.id && data.status) {
        if (visit.update === previousUpdate || visit.update.updatedAt <= data.updatedAt) setTicket(data);
      } else {
        history.push(status === "open" ? `/tickets/${ticketId}` : "/tickets");
      }
    } catch (err) {
      if (visitRef.current !== visit) return;
      setUpdatingStatus(false);
      toastError(err);
    }
  };

  const handleDrawerOpen = () => {
    setDrawerOpen(true);
  };

  const handleDrawerClose = event => {
    restoreInspectorFocus.current = event.type === "keydown" || event.detail === 0;
    setDrawerOpen(false);
  };

  return (
    <div className={classes.root}>
      <Paper square elevation={0} className={classes.mainWrapper}>
        <TicketHeader loading={loading}>
          <TicketInfo
            contact={contact}
            ticket={ticket}
            onClick={handleDrawerOpen}
            triggerRef={inspectorTrigger}
            triggerAction={inspectorTriggerAction}
            expanded={drawerOpen}
          />
          {ticketLoaded && <TicketActionButtons ticket={ticket} loading={updatingStatus} onUpdateStatus={updateTicketStatus} />}
        </TicketHeader>
        <ReplyMessageProvider>
          <MessagesList
            ticketId={ticketId}
            isGroup={String(ticket.id) === ticketId ? ticket.isGroup : undefined}
            canReact={ticketLoaded && ticket.status === "open" && (user?.profile === "admin" || user?.id === ticket.userId)}
          ></MessagesList>
          <MessageInput ticketStatus={ticketLoaded ? ticket.status : undefined} contact={contact} />
        </ReplyMessageProvider>
      </Paper>
      <ContactDrawer
        open={drawerOpen}
        handleDrawerClose={handleDrawerClose}
        contact={contact}
        ticket={ticket}
        loading={loading}
      />
    </div>
  );
};

export default Ticket;
