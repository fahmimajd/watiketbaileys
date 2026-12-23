import { useCallback, useContext, useLayoutEffect, useRef, useState } from "react";
import { AuthContext } from "../../context/Auth/AuthContext";
import { readSession } from "../useAuth.js";
import { getHoursCloseTicketsAuto } from "../../config";
import toastError from "../../errors/toastError";

import api from "../../services/api";

const useTickets = ({
    enabled = true,
    searchParam,
    pageNumber,
    status,
    date,
    showAll,
    queueIds,
    withUnreadMessages,
    errorClassName,
    onSnapshot,
}) => {
    const { sessionId } = useContext(AuthContext);
    const [loading, setLoading] = useState(enabled);
    const [failed, setFailed] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [tickets, setTickets] = useState([]);
    const [count, setCount] = useState(0);
    const pendingChanges = useRef(null);
    const recordTicketChange = useCallback((id, patch) => {
        const changes = pendingChanges.current;
        const previous = changes?.get(id);
        // Scope loss is final for this snapshot; a routing update can undo a queue miss.
        if (changes && previous !== null && (previous !== false || !patch || "queueId" in patch)) {
            changes.set(id, patch ? { ...previous, ...patch } : patch);
        }
    }, []);

    useLayoutEffect(() => {
        if (!enabled) {
            setLoading(false);
            setHasMore(false);
            return;
        }
        let active = true;
        const isCurrent = () => active && readSession().id === sessionId;
        setLoading(true);
        const delayDebounceFn = setTimeout(() => {
            const fetchTickets = async() => {
                const changes = onSnapshot ? new Map() : null;
                pendingChanges.current = changes;
                try {
                    const { data } = await api.get("/tickets", {
                        authSession: { id: sessionId },
                        params: {
                            searchParam,
                            pageNumber,
                            status,
                            date,
                            showAll,
                            queueIds,
                            withUnreadMessages,
                        },
                    })
                    if (!isCurrent()) return;
                    pendingChanges.current = null;
                    const snapshot = changes?.size ? data.tickets.flatMap(ticket => {
                        const patch = changes.get(ticket.id);
                        return patch === null || patch === false ? [] : patch ? [{ ...ticket, ...patch }] : [ticket];
                    }) : data.tickets;
                    if (onSnapshot) onSnapshot(snapshot, changes);
                    else setTickets(snapshot);

                    let horasFecharAutomaticamente = getHoursCloseTicketsAuto(); 

                    if (status === "open" && horasFecharAutomaticamente && horasFecharAutomaticamente !== "" &&
                        horasFecharAutomaticamente !== "0" && Number(horasFecharAutomaticamente) > 0) {

                        let dataLimite = new Date()
                        dataLimite.setHours(dataLimite.getHours() - Number(horasFecharAutomaticamente))

                        snapshot.forEach(ticket => {
                            if (ticket.status !== "closed") {
                                let dataUltimaInteracaoChamado = new Date(ticket.updatedAt)
                                if (dataUltimaInteracaoChamado < dataLimite)
                                    closeTicket(ticket)
                            }
                        })
                    }

                    setHasMore(data.hasMore)
                    setCount(data.count)
                    setFailed(false)
                    setLoading(false)
                } catch (err) {
                    if (!isCurrent()) return;
                    pendingChanges.current = null;
                    setFailed(true)
                    setLoading(false)
                    toastError(err, errorClassName)
                }
            }

            const closeTicket = ticket => {
                api.put(`/tickets/${ticket.id}`, {
                    status: "closed",
                    userId: ticket.userId || null,
                }, { authSession: { id: sessionId } }).catch(error => {
                    if (isCurrent()) toastError(error, errorClassName);
                });
            }

            fetchTickets()
        }, 500)
        return () => {
            active = false;
            pendingChanges.current = null;
            clearTimeout(delayDebounceFn);
        };
    }, [
        enabled,
        searchParam,
        pageNumber,
        status,
        date,
        showAll,
        queueIds,
        withUnreadMessages,
        onSnapshot,
        sessionId,
        errorClassName,
    ])

    return { tickets, loading, hasMore, count, failed, recordTicketChange };
};

export default useTickets;