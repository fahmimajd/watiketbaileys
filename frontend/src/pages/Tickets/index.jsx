import React, { useLayoutEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { makeStyles, useTheme } from "@material-ui/core/styles";

import TicketsManager from "../../components/TicketsManager/";
import Ticket from "../../components/Ticket/";

import { i18n } from "../../translate/i18n";

const useStyles = makeStyles((theme) => ({
  workspace: {
    display: "grid",
    gridTemplateRows: "minmax(0, 1fr)",
    gridTemplateColumns: "324px minmax(0, 1fr)",
    height: "100%",
    minHeight: 0,
    [`@media ${theme.workspace.compact}`]: { gridTemplateColumns: "minmax(0, 1fr)" },
  },
  inbox: {
    minWidth: 0,
    minHeight: 0,
    borderRight: `1px solid ${theme.palette.divider}`,
    [`@media ${theme.workspace.compact}`]: { borderRight: 0 },
  },
  conversation: {
    minWidth: 0,
    minHeight: 0,
    overflow: "hidden",
  },
  inactive: {
    [`@media ${theme.workspace.compact}`]: { display: "none" },
  },
  empty: {
    display: "grid",
    height: "100%",
    placeItems: "center",
    padding: theme.spacing(4),
    textAlign: "center",
    color: theme.palette.text.secondary,
  },
}));

const Chat = () => {
  const classes = useStyles();
  const theme = useTheme();
  const { ticketId } = useParams();
  const inbox = useRef(null);
  const previousTicketId = useRef(ticketId);

  useLayoutEffect(() => {
    const lastTicketId = previousTicketId.current;
    previousTicketId.current = ticketId;
    if (lastTicketId && !ticketId && window.matchMedia(theme.workspace.compact).matches) {
      const row = inbox.current.querySelector(`[data-ticket-id="${CSS.escape(lastTicketId)}"][tabindex="0"]`);
      (row?.getClientRects().length ? row : inbox.current).focus();
    }
  }, [ticketId, theme.workspace.compact]);

  return (
    <div className={classes.workspace}>
      <section ref={inbox} tabIndex={-1} aria-label={i18n.t("mainDrawer.listItems.tickets")} className={`${classes.inbox} ${ticketId ? classes.inactive : ""}`}>
        <TicketsManager />
      </section>
      <section aria-label={i18n.t("chat.conversation")} className={`${classes.conversation} ${ticketId ? "" : classes.inactive}`}>
        {ticketId ? <Ticket /> : <div className={classes.empty}>{i18n.t("chat.noTicketMessage")}</div>}
      </section>
    </div>
  );
};

export default Chat;
