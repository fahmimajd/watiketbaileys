import React, { useEffect, useState } from "react";
import QRCode from "qrcode.react";
import { subscribe } from "../../services/socket-io";
import toastError from "../../errors/toastError";

import { Dialog, DialogContent, DialogTitle, Typography } from "@material-ui/core";
import { i18n } from "../../translate/i18n";
import api from "../../services/api";
import { useManagementDialogStyles } from "../ManagementList/dialogStyles";

const QrcodeModal = ({ open, onClose, whatsAppId }) => {
	const dialog = useManagementDialogStyles();
	const [qrCode, setQrCode] = useState("");

	useEffect(() => {
		if (!open || !whatsAppId) return;
		let current = true;
		let received = false;
		setQrCode("");
		const unsubscribe = subscribe({ whatsappPairing: data => {
			if (data.id !== whatsAppId) return;
			received = true;
			if (data.complete) onClose();
			else setQrCode(data.qrcode);
		} });
		api.get(`/whatsappsession/${whatsAppId}`).then(({ data }) => {
			if (current && !received) setQrCode(data.qrcode);
		}).catch(err => {
			if (current && !received) {
				toastError(err);
				onClose();
			}
		});
		return () => {
			current = false;
			unsubscribe();
		};
	}, [open, whatsAppId, onClose]);

	return (
		<Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth scroll="paper" classes={{ paper: dialog.paper }} aria-labelledby="qr-dialog-title">
			<DialogTitle id="qr-dialog-title">{i18n.t("qrCode.title")}</DialogTitle>
			<DialogContent dividers>
				<Typography gutterBottom>{i18n.t("qrCode.message")}</Typography>
				{qrCode ? (
					<QRCode value={qrCode} size={256} style={{ maxWidth: "100%", height: "auto", display: "block", marginInline: "auto" }} />
				) : (
					<Typography color="textSecondary" role="status">{i18n.t("qrCode.waiting")}</Typography>
				)}
			</DialogContent>
		</Dialog>
	);
};

export default React.memo(QrcodeModal);
