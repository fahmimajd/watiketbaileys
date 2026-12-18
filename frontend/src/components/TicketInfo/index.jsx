import React, { useContext } from "react";

import { Avatar, ButtonBase, Typography, makeStyles } from "@material-ui/core";
import { Contact } from "lucide-react";

import { i18n } from "../../translate/i18n";
import { WideTicketHeaderContext } from "../TicketHeader";

const useStyles = makeStyles((theme) => ({
  trigger: {
    justifyContent: "flex-start",
    flex: "1 1 0",
    minWidth: 0,
    textAlign: "left",
    minHeight: 44,
    gap: theme.spacing(1),
    borderRadius: theme.shape.borderRadius,
    "&:hover $contactAction": { backgroundColor: theme.palette.action.hover },
  },
  avatar: { width: 30, height: 30, flexShrink: 0, backgroundColor: theme.workspace.avatar },
  hiddenAvatar: { display: "none" },
  summary: { minWidth: 0, flex: 1 },
  title: { fontSize: "0.9375rem", fontWeight: 600 },
  assignment: { fontSize: "0.6875rem" },
  contactAction: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    gap: theme.spacing(1),
    padding: theme.spacing(0, 2),
    minWidth: 44,
    minHeight: 36,
    border: `1px solid ${theme.workspace.controlBorder}`,
    borderRadius: theme.shape.borderRadius,
    fontSize: "0.8125rem",
    fontWeight: 500,
    whiteSpace: "nowrap",
  },
}));

const TicketInfo = ({ contact, ticket, onClick, triggerRef, triggerAction, expanded }) => {
  const classes = useStyles();
  const wide = useContext(WideTicketHeaderContext);
  const contactLabel = i18n.t("contactDrawer.header");
  const assignment = ticket.user?.name
    ? `${i18n.t("messagesList.header.assignedTo")} ${ticket.user.name}`
    : i18n.t("messagesList.header.unassigned");
  const assignmentId = `ticket-assignment-${ticket.id}`;

  return (
    <ButtonBase
      ref={triggerRef}
      action={triggerAction}
      className={classes.trigger}
      onClick={onClick}
      aria-label={`${contactLabel}: ${contact.name} #${ticket.id}`}
      aria-describedby={assignmentId}
      aria-expanded={expanded}
      aria-controls="contact-inspector"
    >
      <Avatar src={contact.profilePicUrl} aria-hidden="true" className={`${classes.avatar} ${wide ? "" : classes.hiddenAvatar}`} />
      <span className={classes.summary}>
        <Typography component="span" display="block" noWrap className={classes.title} title={`${contact.name} #${ticket.id}`}>
          {contact.name} #{ticket.id}
        </Typography>
        <Typography component="span" display="block" variant="caption" color="textSecondary" noWrap className={classes.assignment} id={assignmentId} title={assignment}>
          {assignment}
        </Typography>
      </span>
      <span className={classes.contactAction} aria-hidden="true">
        <Contact size={16} strokeWidth={1.75} />
        {wide && contactLabel}
      </span>
    </ButtonBase>
  );
};

export default TicketInfo;
