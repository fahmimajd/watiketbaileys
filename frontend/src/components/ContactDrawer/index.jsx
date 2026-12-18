import React, { useState, useLayoutEffect, useRef } from "react";

import { makeStyles, useTheme } from "@material-ui/core/styles";
import Typography from "@material-ui/core/Typography";
import IconButton from "@material-ui/core/IconButton";
import { PenLine, X } from "lucide-react";
import Link from "@material-ui/core/Link";
import Avatar from "@material-ui/core/Avatar";
import Button from "@material-ui/core/Button";
import Paper from "@material-ui/core/Paper";
import Modal from "@material-ui/core/Modal";
import useMediaQuery from "@material-ui/core/useMediaQuery";

import { i18n } from "../../translate/i18n";

import ContactModal from "../ContactModal";
import ContactDrawerSkeleton from "../ContactDrawerSkeleton";
import MarkdownWrapper from "../MarkdownWrapper";

const useStyles = makeStyles(theme => ({
	inspector: {
		display: "flex",
		flexDirection: "column",
		width: "min(300px, 100%)",
		borderLeft: `1px solid ${theme.palette.divider}`,
		flexShrink: 0,
		position: "relative",
		"&[hidden]": { display: "none" },
	},
	overlay: {
		position: "absolute",
		inset: "48px 0 0 auto",
		boxShadow: theme.shadows[1],
		[`@media ${theme.workspace.compact}`]: { inset: "88px 0 0", width: "100%", borderLeft: 0 },
	},
	header: {
		display: "flex",
		alignItems: "center",
		justifyContent: "space-between",
		minHeight: 48,
		padding: theme.spacing(0, 2, 0, 4),
		borderBottom: `1px solid ${theme.palette.divider}`,
		flexShrink: 0,
	},
	close: {
		color: theme.palette.text.secondary,
		width: 36,
		height: 36,
		[`@media ${theme.workspace.compact}`]: { width: 44, height: 44 },
	},
	content: {
		minHeight: 0,
		overflow: "auto",
		overflowWrap: "anywhere",
		...theme.scrollbarStyles,
	},
	contactAvatar: {
		width: 44,
		height: 44,
		fontSize: "0.875rem",
		fontWeight: 600,
		"&.MuiAvatar-colorDefault": { backgroundColor: theme.workspace.avatar, color: theme.palette.text.primary },
	},
	contactHeader: {
		display: "flex",
		flexDirection: "column",
		alignItems: "flex-start",
		gap: theme.spacing(1),
		padding: theme.spacing(4),
		borderBottom: `1px solid ${theme.palette.divider}`,
	},
	name: { fontSize: "1rem", fontWeight: 600 },
	phone: { textDecoration: "underline", textUnderlineOffset: 3, minHeight: 24, display: "inline-flex", alignItems: "center" },
	editButton: {
		marginTop: theme.spacing(2),
		borderColor: theme.workspace.controlBorder,
		[`@media ${theme.workspace.compact}`]: { minHeight: 44 },
	},
	contactDetails: {
		padding: theme.spacing(3, 4),
		"& + &": { borderTop: `1px solid ${theme.palette.divider}` },
	},
	properties: {
		display: "grid",
		gridTemplateColumns: "minmax(0, 2fr) minmax(0, 3fr)",
		gap: theme.spacing(2, 3),
		margin: theme.spacing(2, 0, 0),
		"& dd": { margin: 0, minWidth: 0 },
		"& a": { color: theme.palette.primary.main },
		"& code": { whiteSpace: "pre-wrap" },
	},
}));

const ContactDrawer = ({ open, handleDrawerClose, contact, ticket, loading }) => {
	const classes = useStyles();
	const inline = useMediaQuery(useTheme().workspace.inlineInspector);
	const [edit, setEdit] = useState(null);
	const closeButton = useRef(null);
	const lastOverlay = useRef(!inline);
	// Keep the inspector below Edit in the modal stack until Edit finishes closing.
	const overlay = open && (edit ? lastOverlay.current : !inline);

	useLayoutEffect(() => {
		lastOverlay.current = overlay;
		if (open && !overlay) closeButton.current?.focus();
	}, [open, overlay]);

	useLayoutEffect(() => {
		if (!overlay) return;
		const app = document.getElementById("root");
		app.inert = true;
		return () => { app.inert = false; };
	}, [overlay]);

	const words = contact.name?.trim().split(/\s+/u) ?? [];
	const initials = (words.length > 1 ? [words[0], words[words.length - 1]] : words)
		.map(word => word[Symbol.iterator]().next().value).join("").toLocaleUpperCase();
	const properties = !loading && [
		["ticketNumber", ticket.id && `#${ticket.id}`],
		["status", ticket.status && i18n.t(`messagesList.header.status.${ticket.status}`)],
		["queue", ticket.queue?.name],
		["assignee", ticket.user?.name],
	].filter(([, value]) => value);
	const panel = (
		<Paper
			component="aside"
			square
			elevation={0}
			id="contact-inspector"
			role={overlay ? "dialog" : undefined}
			aria-modal={overlay || undefined}
			aria-labelledby="contact-inspector-title"
			className={overlay ? `${classes.inspector} ${classes.overlay}` : classes.inspector}
			hidden={!open}
			onKeyDown={overlay ? undefined : event => {
				if (event.key === "Escape") {
					event.stopPropagation();
					handleDrawerClose(event);
				}
			}}
		>
			<div className={classes.header}>
				<Typography id="contact-inspector-title" component="h2" variant="body1" style={{ fontWeight: 600 }}>
					{i18n.t("contactDrawer.header")}
				</Typography>
				<IconButton autoFocus={overlay} ref={closeButton} className={classes.close} aria-label={i18n.t("contactDrawer.buttons.close")} onClick={handleDrawerClose}>
					<X size={18} strokeWidth={1.75} aria-hidden="true" />
				</IconButton>
			</div>
			{loading ? (
				<ContactDrawerSkeleton classes={classes} />
			) : (
				<div className={classes.content}>
					<div className={classes.contactHeader}>
						<Avatar aria-hidden="true" src={contact.profilePicUrl} className={classes.contactAvatar}>
							{initials || undefined}
						</Avatar>
						<Typography component="h3" className={classes.name}>{contact.name}</Typography>
						{ticket.whatsapp?.name && <Typography variant="body2" color="textSecondary">{ticket.whatsapp.name}</Typography>}
						{contact.number && <Link className={classes.phone} href={`tel:${contact.number}`}>{contact.number}</Link>}
						{contact.email && <Typography variant="body2" color="textSecondary">{contact.email}</Typography>}
						<Button
							variant="outlined"
							size="small"
							className={classes.editButton}
							startIcon={<PenLine size={16} strokeWidth={1.75} aria-hidden="true" />}
							onClick={() => setEdit("open")}
						>
							{i18n.t("contactDrawer.buttons.edit")}
						</Button>
					</div>
					{properties.length > 0 && (
						<section className={classes.contactDetails}>
							<Typography component="h3" variant="subtitle2">{i18n.t("contactDrawer.ticket")}</Typography>
							<dl className={classes.properties}>
								{properties.map(([label, value]) => (
									<React.Fragment key={label}>
										<Typography component="dt" variant="body2" color="textSecondary">{i18n.t(`contactDrawer.${label}`)}</Typography>
									<Typography component="dd" variant="body2">{value}</Typography>
								</React.Fragment>
								))}
							</dl>
						</section>
					)}
					{Boolean(contact.extraInfo?.length) && (
						<section className={classes.contactDetails}>
							<Typography component="h3" variant="subtitle2">{i18n.t("contactDrawer.extraInfo")}</Typography>
							<dl className={classes.properties}>
								{contact.extraInfo.map(info => (
									<React.Fragment key={info.id}>
										<Typography component="dt" variant="body2" color="textSecondary">{info.name}</Typography>
										<Typography component="dd" variant="body2"><MarkdownWrapper>{info.value}</MarkdownWrapper></Typography>
									</React.Fragment>
								))}
							</dl>
						</section>
					)}
				</div>
			)}
		</Paper>
	);

	return (
		<>
			{overlay ? (
				<Modal
					id="contact-inspector-modal"
					open
					disableRestoreFocus
					onClose={(event, reason) => { if (reason === "escapeKeyDown") handleDrawerClose(event); }}
					BackdropProps={{ className: "contact-inspector-scrim", style: { backgroundColor: "rgba(0, 0, 0, 0.42)" } }}
				>
					{panel}
				</Modal>
			) : panel}
			{!loading && <ContactModal inspectorEdit open={edit === "open"} onClose={() => setEdit("closing")} onExited={() => setEdit(null)} contactId={contact.id} />}
		</>
	);
};

export default ContactDrawer;
