import React, { useContext, useEffect, useRef, useState } from "react";

import { Button, Menu, MenuItem } from "@material-ui/core";
import { Ellipsis } from "lucide-react";

import { i18n } from "../../translate/i18n";
import api from "../../services/api";
import useNoticePopover from "../../hooks/useNoticePopover";
import ConfirmationModal from "../ConfirmationModal";
import toastError from "../../errors/toastError";
import { Can } from "../Can";
import { AuthContext } from "../../context/Auth/AuthContext";

const TicketOptionsMenu = ({ ticket, wide, loading, triggerRef, fallbackRef, onReturn, onTransfer }) => {
	const [confirmationOpen, setConfirmationOpen] = useState(false);
	const [anchorEl, setAnchorEl] = useState(null);
	const afterMenu = useRef(null);
	const noticeMenu = useNoticePopover();
	const { user } = useContext(AuthContext);

	useEffect(() => setAnchorEl(null), [wide]);
	const closeMenu = () => setAnchorEl(null);
	const openMenu = event => setAnchorEl(event.currentTarget);
	const actionsLabel = i18n.t("ticketOptionsMenu.actions");
	const triggerId = `ticket-actions-${ticket.id}`;
	const menuId = `${triggerId}-menu`;

	const handleDeleteTicket = async () => {
		try {
			await api.delete(`/tickets/${ticket.id}`);
		} catch (err) {
			toastError(err);
		}
	};

	const openAfterMenu = action => {
		afterMenu.current = action;
		closeMenu();
	};

	const finishClosingMenu = () => {
		(triggerRef.current || fallbackRef.current)?.focus();
		const action = afterMenu.current;
		afterMenu.current = null;
		action?.();
	};

	const renderOptions = canDelete => {
		const showTrigger = !wide || canDelete;
		const menuOpen = showTrigger && Boolean(anchorEl);
		return (
			<>
				{showTrigger && (
					<Button
						id={triggerId}
						data-responsive-ticket-action="actions"
						ref={triggerRef}
						size="small"
						aria-label={actionsLabel}
						aria-haspopup="menu"
						aria-controls={menuOpen ? menuId : undefined}
						aria-expanded={menuOpen}
						startIcon={wide ? undefined : <Ellipsis size={16} strokeWidth={1.75} aria-hidden="true" />}
						onClick={openMenu}
						onKeyDown={event => {
							if (event.key === "ArrowDown") {
								event.preventDefault();
								openMenu(event);
							}
						}}
					>
						{wide ? <Ellipsis size={16} strokeWidth={1.75} aria-hidden="true" /> : actionsLabel}
					</Button>
				)}
				<Menu
					{...noticeMenu}
					anchorEl={anchorEl}
					getContentAnchorEl={null}
					anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
					transformOrigin={{ vertical: "top", horizontal: "right" }}
					MenuListProps={{ id: menuId, "aria-labelledby": triggerId }}
					open={menuOpen}
					onClose={closeMenu}
					onExited={finishClosingMenu}
					disableRestoreFocus
				>
					{!wide && [
						<MenuItem key="return" disabled={loading} onClick={() => { closeMenu(); onReturn(); }}>
							{i18n.t("messagesList.header.buttons.return")}
						</MenuItem>,
						<MenuItem key="transfer" disabled={loading} onClick={() => openAfterMenu(onTransfer)}>
							{i18n.t("ticketOptionsMenu.transfer")}
						</MenuItem>,
					]}
					{canDelete && (
						<MenuItem onClick={() => openAfterMenu(() => setConfirmationOpen(true))}>
							{i18n.t("ticketOptionsMenu.delete")}
						</MenuItem>
					)}
				</Menu>
			</>
		);
	};

	return (
		<>
			<Can
				role={user.profile}
				perform="ticket-options:deleteTicket"
				yes={() => renderOptions(true)}
				no={() => renderOptions(false)}
			/>
			<ConfirmationModal
				title={`${i18n.t("ticketOptionsMenu.confirmationModal.title")}${
					ticket.id
				} ${i18n.t("ticketOptionsMenu.confirmationModal.titleFrom")} ${
					ticket.contact.name
				}?`}
				open={confirmationOpen}
				onClose={setConfirmationOpen}
				onConfirm={handleDeleteTicket}
			>
				{i18n.t("ticketOptionsMenu.confirmationModal.message")}
			</ConfirmationModal>
		</>
	);
};

export default TicketOptionsMenu;
