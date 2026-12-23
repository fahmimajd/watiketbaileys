import React, { useContext, useRef, useState } from "react";

import { makeStyles } from "@material-ui/core/styles";
import { Button, Typography } from "@material-ui/core";
import { CornerUpLeft, ArrowRightLeft } from "lucide-react";

import { i18n } from "../../translate/i18n";
import TicketOptionsMenu from "../TicketOptionsMenu";
import ButtonWithSpinner from "../ButtonWithSpinner";
import { AuthContext } from "../../context/Auth/AuthContext";
import { WideTicketHeaderContext } from "../TicketHeader";
import TransferTicketModal from "../TransferTicketModal";

const useStyles = makeStyles(theme => ({
	actionButtons: {
		display: "flex",
		alignItems: "center",
		gap: theme.spacing(1),
		flex: "0 0 100%",
		"& .MuiButton-root": { minWidth: 44, minHeight: 44, whiteSpace: "nowrap" },
	},
	wide: {
		flexBasis: "auto",
	},
	secondary: { color: theme.palette.text.secondary, "&.MuiButton-root": { paddingInline: 8 } },
	status: {
		marginRight: "auto",
		color: theme.palette.text.secondary,
		fontWeight: 600,
		paddingRight: theme.spacing(1),
	},
	primary: theme.palette.type === "dark" ? { "&.MuiButton-containedPrimary:hover": { backgroundColor: theme.palette.primary.light } } : {},
}));

const TicketActionButtons = ({ ticket, loading, onUpdateStatus }) => {
	const classes = useStyles();
	const wide = useContext(WideTicketHeaderContext);
	const transferButtonRef = useRef(null);
	const actionsButtonRef = useRef(null);
	const [transferOpen, setTransferOpen] = useState(false);
	const isOpen = ticket.status === "open";
	const { user } = useContext(AuthContext);

	const primaryAction = isOpen ? "resolve" : ticket.status === "closed" ? "reopen" : ticket.status === "pending" ? "accept" : null;
	const openTransfer = () => setTransferOpen(true);
	const restoreTransferFocus = () => (transferButtonRef.current || actionsButtonRef.current)?.focus();

	const returnTicket = () => onUpdateStatus("pending", null);

	if (!primaryAction) return null;

	return (
		<div className={wide ? `${classes.actionButtons} ${classes.wide}` : classes.actionButtons}>
			<Typography component="span" variant="caption" className={classes.status}>
				{i18n.t(`messagesList.header.status.${ticket.status}`)}
			</Typography>
			{isOpen && wide && (
				<>
					<ButtonWithSpinner className={classes.secondary} data-responsive-ticket-action="wide-return" loading={loading} disabled={loading} size="small" onClick={returnTicket} startIcon={<CornerUpLeft size={16} aria-hidden="true" />}>
						{i18n.t("messagesList.header.buttons.return")}
					</ButtonWithSpinner>
					<Button className={classes.secondary} data-responsive-ticket-action="wide-transfer" ref={transferButtonRef} disabled={loading} size="small" onClick={openTransfer} startIcon={<ArrowRightLeft size={16} aria-hidden="true" />}>
						{i18n.t("ticketOptionsMenu.transfer")}
					</Button>
				</>
			)}
			{isOpen && (
				<>
					<TicketOptionsMenu
						ticket={ticket}
						wide={wide}
						loading={loading}
						triggerRef={actionsButtonRef}
						fallbackRef={transferButtonRef}
						onReturn={returnTicket}
						onTransfer={openTransfer}
					/>
					<TransferTicketModal
						modalOpen={transferOpen}
						onClose={() => setTransferOpen(false)}
						onExited={restoreTransferFocus}
						ticketid={ticket.id}
						ticketWhatsappId={ticket.whatsappId}
					/>
				</>
			)}
			<ButtonWithSpinner
				loading={loading}
				size="small"
				variant="contained"
				className={classes.primary}
				color="primary"
				onClick={() => onUpdateStatus(isOpen ? "closed" : "open", isOpen && user?.profile === "admin" ? undefined : user?.id)}
			>
				{i18n.t(`messagesList.header.buttons.${primaryAction}`)}
			</ButtonWithSpinner>
		</div>
	);
};

export default TicketActionButtons;
