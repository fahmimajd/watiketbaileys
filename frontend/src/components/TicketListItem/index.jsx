import React, { useState, useEffect, useRef, useContext } from "react";

import { useHistory, useParams } from "react-router-dom";
import { parseISO, format, isSameDay } from "date-fns";

import { makeStyles } from "@material-ui/core/styles";
import ListItem from "@material-ui/core/ListItem";
import ListItemText from "@material-ui/core/ListItemText";
import ListItemAvatar from "@material-ui/core/ListItemAvatar";
import Typography from "@material-ui/core/Typography";
import Avatar from "@material-ui/core/Avatar";
import Divider from "@material-ui/core/Divider";
import Badge from "@material-ui/core/Badge";

import { i18n } from "../../translate/i18n";

import api from "../../services/api";
import ButtonWithSpinner from "../ButtonWithSpinner";
import MarkdownWrapper from "../MarkdownWrapper";
import { Tooltip } from "@material-ui/core";
import { AuthContext } from "../../context/Auth/AuthContext";
import toastError from "../../errors/toastError";

const useStyles = makeStyles(theme => ({
  ticket: {
    position: "relative",
    minHeight: 60,
    gap: theme.spacing(2),
    padding: theme.spacing(1.25, 3),
    alignItems: "center",
    "&:hover": { backgroundColor: theme.palette.action.hover },
    "&.Mui-selected, &.Mui-selected:hover": { backgroundColor: theme.palette.action.selected },
    "& .MuiListItemAvatar-root": { minWidth: 0 },
    "& .MuiAvatar-root": { width: 32, height: 32 },
    "& .MuiListItemText-root": { minWidth: 0, margin: 0 },
  },
  inbox: {
    minHeight: 56,
    padding: theme.spacing(1, 3),
    "& .MuiAvatar-root": {
      width: 30,
      height: 30,
      backgroundColor: theme.workspace.avatar,
      color: theme.palette.text.primary,
      fontSize: "0.6875rem",
      fontWeight: 600,
    },
    "& $name": { fontSize: "0.875rem", lineHeight: "17px", fontWeight: 500 },
    "& $lastMessageTime": { fontSize: "0.6875rem" },
    "& $contactLastMessage": { lineHeight: "15px" },
    "& $metadata": { fontSize: "0.6875rem", lineHeight: "14px" },
    "& $ticketQueueColor": { width: 2, inset: "8px auto 8px 0", backgroundColor: theme.workspace.controlBorder },
    "&[aria-current=true] $ticketQueueColor": { backgroundColor: theme.palette.primary.main },
    "&[aria-current=true] $name": { fontWeight: 700 },
    "& $acceptButton": { minHeight: 36 },
    [`@media ${theme.workspace.compact}`]: { "& $acceptButton": { minHeight: 44 } },
  },
  unread: {
    "&& $name": { fontWeight: 700 },
    "& $contactLastMessage": { color: theme.palette.text.primary },
  },
  contactNameWrapper: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: theme.spacing(1),
  },
  name: { minWidth: 0, fontWeight: 600, lineHeight: 1.3 },
  lastMessageTime: { flexShrink: 0, fontVariantNumeric: "tabular-nums" },
  contactLastMessage: { minWidth: 0, fontSize: "0.75rem", lineHeight: 1.3 },
  newMessagesCount: {
    flexShrink: 0,
    "& .MuiBadge-badge": {
      position: "static",
      transform: "none",
      color: theme.palette.primary.contrastText,
      backgroundColor: theme.palette.primary.main,
    },
    "& .MuiBadge-invisible": { display: "none" },
  },
  acceptButton: { flexShrink: 0 },
  ticketQueueColor: {
    width: 3,
    position: "absolute",
    inset: "0 auto 0 0",
  },
  metadata: { display: "block", lineHeight: 1.25 },
}));

const TicketListItem = ({ ticket, inbox = false }) => {
	const classes = useStyles();
	const history = useHistory();
	const [loading, setLoading] = useState(false);
	const { ticketId } = useParams();
	const isMounted = useRef(true);
	const { user } = useContext(AuthContext);

	useEffect(() => {
		return () => {
			isMounted.current = false;
		};
	}, []);

	const handleAcepptTicket = async id => {
		setLoading(true);
		try {
			await api.put(`/tickets/${id}`, {
				status: "open",
				userId: user?.id,
			});
		} catch (err) {
			setLoading(false);
			toastError(err);
		}
		if (isMounted.current) {
			setLoading(false);
		}
		history.push(`/tickets/${id}`);
	};

	const handleSelectTicket = id => {
		history.push(`/tickets/${id}`);
	};

	const unread = ticket.unreadMessages > 0;
	const queueName = ticket.queue?.name || (inbox && i18n.t("ticketsList.noQueue"));
	const metadata = [
		ticket.status === "closed" && i18n.t("tickets.tabs.closed.title"),
		inbox && ticket.status === "pending" && i18n.t("ticketsList.pendingHeader"),
		queueName,
		ticket.whatsapp?.name,
		inbox && ticket.status === "open" && (ticket.userId === user.id
			? i18n.t("ticketsList.assignedToYou")
			: ticket.user?.name || i18n.t(ticket.userId ? "ticketsList.assigned" : "ticketsList.unassigned")),
	].filter(Boolean).join(" · ");
	const words = inbox ? ticket.contact.name.trim().split(/\s+/u) : [];
	const initials = (words.length > 1 ? [words[0], words[words.length - 1]] : words)
		.map(word => word[Symbol.iterator]().next().value).join("").toLocaleUpperCase();
	const preview = ticket.lastMessage;
	const previewTitle = inbox && preview && !preview.includes("BEGIN:VCARD") && !preview.includes("data:image/")
		? preview.slice(0, 512)
		: undefined;

	return (
		<React.Fragment key={ticket.id}>
			<ListItem
				dense
				button={ticket.status !== "pending"}
				onClick={e => {
					if (ticket.status === "pending") return;
					handleSelectTicket(ticket.id);
				}}
				selected={Boolean(ticketId && +ticketId === ticket.id)}
				aria-current={+ticketId === ticket.id ? "true" : undefined}
				data-ticket-id={ticket.id}
				className={inbox ? `${classes.ticket} ${classes.inbox}${unread ? ` ${classes.unread}` : ""}` : classes.ticket}
			>
				<Tooltip
					arrow
					placement="right"
					title={queueName || i18n.t("ticketsList.noQueue")}
				>
					<span
						style={{ backgroundColor: ticket.queue?.color || (inbox ? undefined : "#7C7C7C") }}
						className={classes.ticketQueueColor}
					></span>
				</Tooltip>
				<ListItemAvatar>
					<Avatar src={ticket?.contact?.profilePicUrl} aria-hidden={inbox || undefined}>{initials || undefined}</Avatar>
				</ListItemAvatar>
				<ListItemText
					disableTypography
					primary={
						<span className={classes.contactNameWrapper}>
							<Typography
								className={classes.name}
								title={inbox ? ticket.contact.name : undefined}
								noWrap
								component="span"
								variant="body2"
								color="textPrimary"
							>
								{ticket.contact.name}
							</Typography>
							{ticket.lastMessage && (
								<Typography
									className={classes.lastMessageTime}
									component="span"
									variant="caption"
									color="textSecondary"
								>
									{isSameDay(parseISO(ticket.updatedAt), new Date()) ? (
										<>{format(parseISO(ticket.updatedAt), "HH:mm")}</>
									) : (
										<>{format(parseISO(ticket.updatedAt), "dd/MM/yyyy")}</>
									)}
								</Typography>
							)}
						</span>
					}
					secondary={
						<>
							<span className={classes.contactNameWrapper}>
								<Typography className={classes.contactLastMessage} noWrap component="span" variant="body2" color="textSecondary"
									title={previewTitle}>
									{preview ? <MarkdownWrapper>{preview}</MarkdownWrapper> : <br />}
								</Typography>
								<Badge className={classes.newMessagesCount} badgeContent={ticket.unreadMessages}
									role={inbox && unread ? "img" : undefined}
									aria-label={inbox && unread ? i18n.t("ticketsList.unread", { count: ticket.unreadMessages }) : undefined} />
							</span>
							<Typography className={classes.metadata} noWrap component="span" variant="caption" color="textSecondary" title={inbox ? metadata : undefined}>
								{metadata}
							</Typography>
						</>
					}
				/>
				{ticket.status === "pending" && (
					<ButtonWithSpinner
						color="primary"
						variant="contained"
						className={classes.acceptButton}
						size="small"
						loading={loading}
						onClick={e => handleAcepptTicket(ticket.id)}
					>
						{i18n.t("ticketsList.buttons.accept")}
					</ButtonWithSpinner>
				)}
			</ListItem>
			<Divider component="li" />
		</React.Fragment>
	);
};

export default TicketListItem;
