import React, { useState, useContext } from "react";

import MenuItem from "@material-ui/core/MenuItem";

import { i18n } from "../../translate/i18n";
import api from "../../services/api";
import ConfirmationModal from "../ConfirmationModal";
import { Menu } from "@material-ui/core";
import { ReplyMessageContext } from "../../context/ReplyingMessage/ReplyingMessageContext";
import useNoticePopover from "../../hooks/useNoticePopover";
import toastError from "../../errors/toastError";

const reactionChoices = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const MessageOptionsMenu = ({ message, menuOpen, handleClose, anchorEl, canReact, reacting, onReact }) => {
  const ownReaction = message.reactions?.find(reaction => reaction.fromMe)?.emoji;
  const reactLabel = i18n.t(ownReaction ? "messageOptionsMenu.changeReaction" : "messageOptionsMenu.addReaction");
  const { setReplyingMessage } = useContext(ReplyMessageContext);
  const noticeMenu = useNoticePopover();
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const handleDeleteMessage = async () => {
    try {
      await api.delete(`/messages/${message.id}`);
    } catch (err) {
      toastError(err);
    }
  };

  const handleRetryMedia = async () => {
    setRetrying(true);
    try {
      await api.post(`/messages/${encodeURIComponent(message.id)}/retry-media`);
    } catch (err) {
      toastError(err);
    } finally {
      setRetrying(false);
      handleClose();
    }
  };

  const hanldeReplyMessage = () => {
    setReplyingMessage(message);
    handleClose();
  };

  const handleOpenConfirmationModal = (e) => {
    setConfirmationOpen(true);
    handleClose();
  };

  return (
    <>
      <ConfirmationModal
        title={i18n.t("messageOptionsMenu.confirmationModal.title")}
        open={confirmationOpen}
        onClose={setConfirmationOpen}
        onConfirm={handleDeleteMessage}
      >
        {i18n.t("messageOptionsMenu.confirmationModal.message")}
      </ConfirmationModal>
      <Menu
        {...noticeMenu}
        anchorEl={anchorEl}
        getContentAnchorEl={null}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
        open={menuOpen}
        onClose={handleClose}
      >
        {message.fromMe && (
          <MenuItem onClick={handleOpenConfirmationModal}>
            {i18n.t("messageOptionsMenu.delete")}
          </MenuItem>
        )}
        {!message.fromMe && !message.isDeleted &&
          !message.mediaUrl && /\[Media gagal diunduh\./.test(message.body || "") && (
          <MenuItem disabled={retrying} onClick={handleRetryMedia}>
            {retrying ? i18n.t("messageOptionsMenu.retryingMedia") : i18n.t("messageOptionsMenu.retryMedia")}
          </MenuItem>
        )}
        <MenuItem onClick={hanldeReplyMessage}>
          {i18n.t("messageOptionsMenu.reply")}
        </MenuItem>
        {canReact && (reacting ? (
          <MenuItem disabled>{i18n.t("messageOptionsMenu.sendingReaction")}</MenuItem>
        ) : [
          ...reactionChoices.filter(emoji => emoji !== ownReaction).map(emoji => (
            <MenuItem key={emoji} style={{ minHeight: 44 }} onClick={() => onReact(emoji)}>
              {reactLabel} {emoji}
            </MenuItem>
          )),
          ownReaction && <MenuItem key="remove" style={{ minHeight: 44 }} onClick={() => onReact("")}>
            {i18n.t("messageOptionsMenu.removeReaction")}
          </MenuItem>
        ])}
      </Menu>
    </>
  );
};

export default MessageOptionsMenu;
