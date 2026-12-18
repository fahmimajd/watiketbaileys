import React, { useState, useRef, useEffect, useContext, useCallback } from "react";
import { useHistory } from "react-router-dom";
import { format } from "date-fns";
import { subscribe } from "../../services/socket-io";
import useSound from "use-sound";

import Popover from "@material-ui/core/Popover";
import IconButton from "@material-ui/core/IconButton";
import List from "@material-ui/core/List";
import ListItem from "@material-ui/core/ListItem";
import ListItemText from "@material-ui/core/ListItemText";
import { makeStyles } from "@material-ui/core/styles";
import Badge from "@material-ui/core/Badge";
import { Bell } from "lucide-react";
import useNoticePopover from "../../hooks/useNoticePopover";

import TicketListItem from "../TicketListItem";
import { i18n } from "../../translate/i18n";
import useTickets from "../../hooks/useTickets";
import alertSound from "../../assets/sound.mp3";
import { AuthContext } from "../../context/Auth/AuthContext";

const useStyles = makeStyles(theme => ({
	tabContainer: {
		overflowY: "auto",
		maxHeight: 350,
		...theme.scrollbarStyles,
	},
	popoverPaper: {
		width: "100%",
		maxWidth: 350,
		marginLeft: theme.spacing(2),
		marginRight: theme.spacing(1),
		[theme.breakpoints.down("sm")]: {
			maxWidth: 270,
		},
	},
	noShadow: {
		boxShadow: "none !important",
	},
	iconButton: {
		color: theme.palette.text.primary,
	},
}));

const NotificationsPopOver = () => {
	const classes = useStyles();

	const history = useHistory();
	const { user } = useContext(AuthContext);
	const ticketIdUrl = +history.location.pathname.split("/")[2];
	const ticketIdRef = useRef(ticketIdUrl);
	const anchorEl = useRef();
	const [isOpen, setIsOpen] = useState(false);
	const noticePopover = useNoticePopover();
	const [notifications, setNotifications] = useState([]);

	const [, setDesktopNotifications] = useState([]);

	const onSnapshot = useCallback((tickets, changes) => setNotifications(previous => {
		if (!changes.size) return tickets;
		const ids = new Set(tickets.map(ticket => ticket.id));
		const added = previous.filter(ticket => changes.has(ticket.id) && !ids.has(ticket.id));
		return added.length ? [...added, ...tickets] : tickets;
	}), []);
	const { recordTicketChange } = useTickets({ withUnreadMessages: "true", onSnapshot });
	const [play] = useSound(alertSound);
	const soundAlertRef = useRef();

	const historyRef = useRef(history);

	useEffect(() => {
		soundAlertRef.current = play;

		if (!("Notification" in window)) {
			console.log("This browser doesn't support notifications");
		} else {
			Notification.requestPermission();
		}
	}, [play]);

	useEffect(() => {
		ticketIdRef.current = ticketIdUrl;
	}, [ticketIdUrl]);

	const userId = user?.id;
	useEffect(() => {
		const updateUnreadTicket = ticket => {
			const unread = ticket.unreadMessages > 0 && (ticket.status === "open" || ticket.status === "pending");
			recordTicketChange(ticket.id, unread && ticket);
			setNotifications(previous => {
				const index = previous.findIndex(row => row.id === ticket.id);
				if (index === -1) return unread ? [ticket, ...previous] : previous;
				return unread ? previous.map(row => row.id === ticket.id ? ticket : row)
					: previous.filter(row => row.id !== ticket.id);
			});
		};

		const onTicket = data => {
			if (data.action === "update" && data.ticket.status !== "closed") updateUnreadTicket(data.ticket);
			if (data.action === "updateUnread" || data.action === "delete" || data.action === "remove" || data.action === "archive" ||
				(data.action === "update" && data.ticket.status === "closed")) {
				const ticketId = data.ticketId ?? data.ticket.id;
				recordTicketChange(ticketId, data.action === "delete" || data.action === "remove" ? null : false);
				setNotifications(prevState => {
					const ticketIndex = prevState.findIndex(t => t.id === ticketId);
					if (ticketIndex !== -1) {
						prevState.splice(ticketIndex, 1);
						return [...prevState];
					}
					return prevState;
				});

				setDesktopNotifications(prevState => {
					const notfiticationIndex = prevState.findIndex(
						n => n.tag === String(ticketId)
					);
					if (notfiticationIndex !== -1) {
						prevState[notfiticationIndex].close();
						prevState.splice(notfiticationIndex, 1);
						return [...prevState];
					}
					return prevState;
				});
			}
		};

		const onMessage = data => {
			if (data.action !== "create") return;
			updateUnreadTicket(data.ticket);
			if (!data.message.read && (data.ticket.userId === userId || !data.ticket.userId)) {
				const shouldNotNotificate =
					(data.message.ticketId === ticketIdRef.current &&
						document.visibilityState === "visible") ||
					(data.ticket.userId && data.ticket.userId !== userId) ||
					data.ticket.isGroup;

				if (shouldNotNotificate) return;

				handleNotifications(data);
			}
		};

		return subscribe({ ticket: onTicket, appMessage: onMessage }, "notification");
	}, [userId, recordTicketChange]);

	const handleNotifications = data => {
		const { message, contact, ticket } = data;

		const options = {
			body: `${message.body} - ${format(new Date(), "HH:mm")}`,
			icon: contact.profilePicUrl,
			tag: ticket.id,
			renotify: true,
		};

		const notification = new Notification(
			`${i18n.t("tickets.notification.message")} ${contact.name}`,
			options
		);

		notification.onclick = e => {
			e.preventDefault();
			window.focus();
			historyRef.current.push(`/tickets/${ticket.id}`);
		};

		setDesktopNotifications(prevState => {
			const notfiticationIndex = prevState.findIndex(
				n => n.tag === notification.tag
			);
			if (notfiticationIndex !== -1) {
				prevState[notfiticationIndex] = notification;
				return [...prevState];
			}
			return [notification, ...prevState];
		});

		soundAlertRef.current();
	};

	const handleClick = () => {
		setIsOpen(prevState => !prevState);
	};

	const handleClickAway = () => {
		setIsOpen(false);
	};

	const NotificationTicket = ({ children }) => {
		return <div onClick={handleClickAway}>{children}</div>;
	};

	return (
		<>
			<IconButton
				onClick={handleClick}
				ref={anchorEl}
				aria-label={i18n.t("notifications.open")}
				className={classes.iconButton}
			>
				<Badge badgeContent={notifications.length} color="secondary">
					<Bell size={16} strokeWidth={1.75} aria-hidden="true" />
				</Badge>
			</IconButton>
			<Popover
				{...noticePopover}
				disableScrollLock
				open={isOpen}
				anchorEl={anchorEl.current}
				anchorOrigin={{
					vertical: "bottom",
					horizontal: "right",
				}}
				transformOrigin={{
					vertical: "top",
					horizontal: "right",
				}}
				classes={{ paper: classes.popoverPaper }}
				onClose={handleClickAway}
			>
				<List dense className={classes.tabContainer}>
					{notifications.length === 0 ? (
						<ListItem>
							<ListItemText>{i18n.t("notifications.noTickets")}</ListItemText>
						</ListItem>
					) : (
						notifications.map(ticket => (
							<NotificationTicket key={ticket.id}>
								<TicketListItem ticket={ticket} />
							</NotificationTicket>
						))
					)}
				</List>
			</Popover>
		</>
	);
};

export default NotificationsPopOver;
