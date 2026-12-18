import React, { useState, useEffect, useReducer, useContext, useCallback } from "react";
import { subscribe } from "../../services/socket-io";

import { makeStyles } from "@material-ui/core/styles";
import List from "@material-ui/core/List";
import Paper from "@material-ui/core/Paper";

import TicketListItem from "../TicketListItem";
import TicketsListSkeleton from "../TicketsListSkeleton";

import useTickets from "../../hooks/useTickets";
import { i18n } from "../../translate/i18n";
import { AuthContext } from "../../context/Auth/AuthContext";

const useStyles = makeStyles(theme => ({
	ticketsListWrapper: {
		display: "flex",
		flex: 1,
		minHeight: 0,
		flexDirection: "column",
		overflow: "hidden",
	},

	ticketsList: {
		flex: 1,
		overflowY: "auto",
		scrollbarGutter: "stable",
		...theme.scrollbarStyles,
	},

	noTicketsText: {
		textAlign: "center",
		color: theme.palette.text.secondary,
		lineHeight: "1.4",
	},

	noTicketsTitle: {
		textAlign: "center",
		fontSize: "0.875rem",
		fontWeight: 600,
		margin: 0,
	},

	noTicketsDiv: {
		display: "flex",
		padding: theme.spacing(8, 5),
		flexDirection: "column",
		alignItems: "center",
		justifyContent: "center",
	},
	list: { padding: 0 },
}));

const reducer = (state, action) => {
	if (action.type === "LOAD_TICKETS") {
		const newTickets = action.payload;

		newTickets.forEach(ticket => {
			const ticketIndex = state.findIndex(t => t.id === ticket.id);
			if (ticketIndex !== -1) {
				state[ticketIndex] = ticket;
			} else {
				state.push(ticket);
			}
		});

		return [...state];
	}

	if (action.type === "RESET_UNREAD") {
		const ticketId = action.payload;

		const ticketIndex = state.findIndex(t => t.id === ticketId);
		if (ticketIndex !== -1) {
			state[ticketIndex].unreadMessages = 0;
		}

		return [...state];
	}

	if (action.type === "UPDATE_TICKET") {
		const ticket = action.payload;

		const ticketIndex = state.findIndex(t => t.id === ticket.id);
		if (ticketIndex !== -1) {
			state.splice(ticketIndex, 1);
		}

		state.unshift(ticket);

		return [...state];
	}

	if (action.type === "PATCH_SEARCH_TICKET") {
		const { ticketId, patch } = action;
		const index = state.findIndex(ticket => ticket.id === ticketId);
		if (index === -1) return state;
		const next = state.slice();
		if (patch === null) next.splice(index, 1);
		else next[index] = { ...state[index], ...patch };
		return next;
	}

	if (action.type === "UPDATE_TICKET_UNREAD_MESSAGES") {
		const ticket = action.payload;

		const ticketIndex = state.findIndex(t => t.id === ticket.id);
		if (ticketIndex !== -1) {
			state.splice(ticketIndex, 1);
		}

		state.unshift(ticket);

		return [...state];
	}

	if (action.type === "UPDATE_TICKET_CONTACT") {
		const contact = action.payload;
		const ticketIndex = state.findIndex(t => t.contactId === contact.id);
		if (ticketIndex !== -1) {
			state[ticketIndex].contact = contact;
		}
		return [...state];
	}

	if (action.type === "DELETE_TICKET") {
		const ticketId = action.payload;
		const ticketIndex = state.findIndex(t => t.id === ticketId);
		if (ticketIndex !== -1) {
			state.splice(ticketIndex, 1);
		}

		return [...state];
	}

	if (action.type === "RESET") {
		return [];
	}
};

	const TicketsList = (props) => {
		const { status, searchParam, showAll, selectedQueueIds, updateCount, style } =
			props;
	const classes = useStyles();
	const [pageNumber, setPageNumber] = useState(1);
	const [ticketsList, dispatch] = useReducer(reducer, []);
	const { user: { id: userId, profile } } = useContext(AuthContext);
	const onSnapshot = useCallback(tickets => dispatch({ type: "LOAD_TICKETS", payload: tickets }), []);

	useEffect(() => {
		dispatch({ type: "RESET" });
	}, [status, showAll, selectedQueueIds]);

	useEffect(() => {
		setPageNumber(1);
	}, [status, searchParam, showAll, selectedQueueIds]);

	const { hasMore, loading, recordTicketChange } = useTickets({
		pageNumber,
		searchParam,
		status,
		showAll,
		queueIds: JSON.stringify(selectedQueueIds),
		errorClassName: "inbox-ticket-error",
		onSnapshot,
	});

	useEffect(() => {
		const matchesQueue = ticket => !selectedQueueIds.length || !ticket.queueId || selectedQueueIds.includes(ticket.queueId);
		const matchesList = ticket => ticket.status === status && matchesQueue(ticket) &&
			(profile !== "admin" || showAll || ticket.status === "pending" || ticket.userId === userId);

		const patchSearchTicket = (ticketId, patch) => {
			recordTicketChange(ticketId, patch);
			dispatch({ type: "PATCH_SEARCH_TICKET", ticketId, patch: patch || null });
		};

		const onTicket = data => {
			if (!status) {
				if (data.action === "update") {
					patchSearchTicket(data.ticket.id, matchesQueue(data.ticket) && data.ticket);
				} else if (data.action === "archive") {
					const { ticketId, queueId, queue, unreadMessages } = data;
					patchSearchTicket(ticketId, matchesQueue(data) && { status: "closed", queueId, queue, unreadMessages });
				} else if (data.action === "delete" || data.action === "remove") {
					patchSearchTicket(data.ticketId, null);
				} else if (data.action === "updateUnread") {
					patchSearchTicket(data.ticketId, { unreadMessages: 0 });
				}
				return;
			}

			if (data.action === "updateUnread") {
				recordTicketChange(data.ticketId, { unreadMessages: 0 });
				dispatch({
					type: "RESET_UNREAD",
					payload: data.ticketId,
				});
			}

			if (data.action === "update") {
				const matches = matchesList(data.ticket);
				recordTicketChange(data.ticket.id, matches && data.ticket);
				if (matches) {
					dispatch({ type: "UPDATE_TICKET", payload: data.ticket });
				} else {
					dispatch({ type: "DELETE_TICKET", payload: data.ticket.id });
				}
			}

			if (data.action === "delete" || data.action === "remove") {
				recordTicketChange(data.ticketId, null);
				dispatch({ type: "DELETE_TICKET", payload: data.ticketId });
			}
		};

		const onMessage = data => {
			if (data.action === "create" && !searchParam && matchesList(data.ticket)) {
				recordTicketChange(data.ticket.id, data.ticket);
				dispatch({
					type: "UPDATE_TICKET_UNREAD_MESSAGES",
					payload: data.ticket,
				});
			}
		};

		const onContact = data => {
			if (data.action === "update") {
				dispatch({
					type: "UPDATE_TICKET_CONTACT",
					payload: data.contact,
				});
			}
		};

		return subscribe({ ticket: onTicket, appMessage: onMessage, contact: onContact }, status || "notification");
	}, [status, searchParam, showAll, profile, userId, selectedQueueIds, recordTicketChange]);

	useEffect(() => {
    if (typeof updateCount === "function") {
      updateCount(ticketsList.length);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketsList]);

	const loadMore = () => {
		setPageNumber(prevState => prevState + 1);
	};

	const handleScroll = e => {
		if (!hasMore || loading) return;

		const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;

		if (scrollHeight - (scrollTop + 100) < clientHeight) {
			e.currentTarget.scrollTop = scrollTop - 100;
			loadMore();
		}
	};

	const empty = status ? "noTickets" : searchParam ? "noResults" : "noSearch";
	const showRows = (status || searchParam) && ticketsList.length > 0;
	return (
    <Paper square elevation={0} className={classes.ticketsListWrapper} style={style}>
			<Paper
				square
				name="closed"
				elevation={0}
				className={classes.ticketsList}
				onScroll={handleScroll}
			>
				<List className={classes.list} aria-busy={loading} aria-label={loading ? i18n.t("ticketsList.loading") : undefined}>
					{!showRows && !loading ? (
						<li className={classes.noTicketsDiv} role="status">
							<span className={classes.noTicketsTitle}>
								{i18n.t(`ticketsList.${empty}Title`)}
							</span>
							<p className={classes.noTicketsText}>
								{i18n.t(`ticketsList.${empty}Message`)}
							</p>
						</li>
					) : (
						<>
							{showRows && ticketsList.map(ticket => (
								<TicketListItem ticket={ticket} key={ticket.id} inbox />
							))}
						</>
					)}
					{loading && <TicketsListSkeleton />}
				</List>
			</Paper>
    </Paper>
	);
};

export default TicketsList;
