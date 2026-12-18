import React, { useEffect, useReducer, useState } from "react";

import { subscribe } from "../../services/socket-io";

import {
  Button,
  IconButton,
  makeStyles,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@material-ui/core";

import MainContainer from "../../components/MainContainer";
import ManagementList, { ManagementListState } from "../../components/ManagementList";
import { i18n } from "../../translate/i18n";
import toastError from "../../errors/toastError";
import api from "../../services/api";
import { Pencil, Trash2 } from "lucide-react";
import QueueModal from "../../components/QueueModal";
import { toast } from "react-toastify";
import ConfirmationModal from "../../components/ConfirmationModal";

const useStyles = makeStyles(theme => ({
  color: {
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(2),
    whiteSpace: "nowrap",
  },
  swatch: {
    width: 16,
    height: 16,
    border: `1px solid ${theme.workspace.controlBorder}`,
  },
  greeting: { minWidth: 0, whiteSpace: "pre-wrap" },
}));

const reducer = (state, action) => {
  if (action.type === "LOAD_QUEUES") {
    const queues = action.payload;
    const newQueues = [];

    queues.forEach((queue) => {
      const queueIndex = state.findIndex((q) => q.id === queue.id);
      if (queueIndex !== -1) {
        state[queueIndex] = queue;
      } else {
        newQueues.push(queue);
      }
    });

    return [...state, ...newQueues];
  }

  if (action.type === "UPDATE_QUEUES") {
    const queue = action.payload;
    const queueIndex = state.findIndex((u) => u.id === queue.id);

    if (queueIndex !== -1) {
      state[queueIndex] = queue;
      return [...state];
    } else {
      return [queue, ...state];
    }
  }

  if (action.type === "DELETE_QUEUE") {
    const queueId = action.payload;
    const queueIndex = state.findIndex((q) => q.id === queueId);
    if (queueIndex !== -1) {
      state.splice(queueIndex, 1);
    }
    return [...state];
  }

  if (action.type === "RESET") {
    return [];
  }
};

const Queues = () => {
  const classes = useStyles();

  const [queues, dispatch] = useReducer(reducer, []);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [queueModalOpen, setQueueModalOpen] = useState(false);
  const [selectedQueue, setSelectedQueue] = useState(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const { data } = await api.get("/queue");
        dispatch({ type: "LOAD_QUEUES", payload: data });

        setLoading(false);
      } catch (err) {
        setLoadError(true);
        toastError(err);
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    const onQueue = (data) => {
      if (data.action === "update" || data.action === "create") {
        dispatch({ type: "UPDATE_QUEUES", payload: data.queue });
      }

      if (data.action === "delete") {
        dispatch({ type: "DELETE_QUEUE", payload: data.queueId });
      }
    };

    return subscribe({ queue: onQueue });
  }, []);

  const handleOpenQueueModal = () => {
    setQueueModalOpen(true);
    setSelectedQueue(null);
  };

  const handleCloseQueueModal = () => {
    setQueueModalOpen(false);
    setSelectedQueue(null);
  };

  const handleEditQueue = (queue) => {
    setSelectedQueue(queue);
    setQueueModalOpen(true);
  };

  const handleCloseConfirmationModal = () => {
    setConfirmModalOpen(false);
    setSelectedQueue(null);
  };

  const handleDeleteQueue = async (queueId) => {
    try {
      await api.delete(`/queue/${queueId}`);
      toast.success(i18n.t("queues.toasts.deleted"));
    } catch (err) {
      toastError(err);
    }
    setSelectedQueue(null);
  };

  return (
    <MainContainer>
      <ConfirmationModal
        title={
          selectedQueue &&
          `${i18n.t("queues.confirmationModal.deleteTitle")} ${
            selectedQueue.name
          }?`
        }
        open={confirmModalOpen}
        onClose={handleCloseConfirmationModal}
        onConfirm={() => handleDeleteQueue(selectedQueue.id)}
      >
        {i18n.t("queues.confirmationModal.deleteMessage")}
      </ConfirmationModal>
      <QueueModal
        open={queueModalOpen}
        onClose={handleCloseQueueModal}
        queueId={selectedQueue?.id}
      />
      <ManagementList
        title={i18n.t("queues.title")}
        loading={loading}
        actions={
          <Button variant="contained" color="primary" onClick={handleOpenQueueModal}>
            {i18n.t("queues.buttons.add")}
          </Button>
        }
      >
        <TableHead>
          <TableRow>
            {["name", "color", "greeting", "actions"].map(column => (
              <TableCell key={column}>{i18n.t(`queues.table.${column}`)}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {queues.map(queue => (
            <TableRow key={queue.id}>
              <TableCell>{queue.name}</TableCell>
              <TableCell>
                {queue.color ? <span className={classes.color}>
                  <span className={classes.swatch} style={{ backgroundColor: queue.color }} aria-hidden="true" />
                  {queue.color}
                </span> : "–"}
              </TableCell>
              <TableCell className={classes.greeting}>{queue.greetingMessage || "–"}</TableCell>
              <TableCell>
                <IconButton size="small" aria-label={`${i18n.t("management.edit")} ${queue.name}`} onClick={() => handleEditQueue(queue)}>
                  <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
                </IconButton>
                <IconButton size="small" aria-label={`${i18n.t("management.delete")} ${queue.name}`} onClick={() => {
                  setSelectedQueue(queue);
                  setConfirmModalOpen(true);
                }}>
                  <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                </IconButton>
              </TableCell>
            </TableRow>
          ))}
          <ManagementListState loading={loading} error={loadError} empty={!queues.length} columns={4} />
        </TableBody>
      </ManagementList>
    </MainContainer>
  );
};

export default Queues;
