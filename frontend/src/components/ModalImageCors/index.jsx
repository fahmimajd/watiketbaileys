import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, ButtonBase, Dialog, DialogActions } from "@material-ui/core";
import { makeStyles } from "@material-ui/core/styles";
import { RotateCcw, RotateCw } from "lucide-react";
import api from "../../services/api";
import { i18n } from "../../translate/i18n";

const useStyles = makeStyles(theme => ({
	opener: { width: 250, maxWidth: "100%", borderRadius: 8 },
	thumbnail: {
		display: "block",
		objectFit: "cover",
		width: "100%",
		aspectRatio: "5 / 4",
		borderRadius: "inherit",
	},
	paper: {
		margin: 16,
		width: "min(1200px, calc(100% - 32px))",
		height: "calc(100dvh - 32px)",
		maxHeight: "none",
	},
	stage: {
		position: "relative",
		flex: "1 1 0",
		minHeight: 0,
		overflow: "auto",
		containerType: "size",
		backgroundColor: theme.palette.background.default,
		"&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
	},
	frame: { position: "relative", minWidth: "100%", height: "100%", minHeight: "100%", overflow: "hidden" },
	image: { position: "absolute", top: "50%", left: "50%" },
	status: { position: "absolute", inset: 0, display: "grid", placeItems: "center", padding: theme.spacing(2) },
	actions: { flexWrap: "wrap", gap: theme.spacing(0.5), borderTop: `1px solid ${theme.palette.divider}` },
	action: { minHeight: 44, minWidth: 44 },
	downloadError: { width: "100%", padding: theme.spacing(1, 2), color: theme.palette.error.main },
}));

const ModalImageCors = ({ imageUrl }) => {
	const classes = useStyles();
	const [file, setFile] = useState(null);
	const [open, setOpen] = useState(false);
	const [turns, setTurns] = useState(0);
	const [zoomed, setZoomed] = useState(false);
	const [image, setImage] = useState(null);
	const [exportState, setExportState] = useState(null);
	const imageRef = useRef(null);
	const stageRef = useRef(null);
	const startedOutside = useRef(false);
	const src = file?.imageUrl === imageUrl ? file.src : imageUrl;
	const currentImage = image?.src === src ? image : null;
	const sideways = turns % 2 !== 0;
	const frameSize = zoomed && currentImage?.width ? {
		width: sideways ? currentImage.height : currentImage.width,
		height: sideways ? currentImage.width : currentImage.height,
	} : undefined;

	useEffect(() => {
		setFile(null);
		if (!imageUrl) return;
		let active = true;
		let url;
		api.get(imageUrl, { responseType: "blob" }).then(({ data }) => {
			if (!active) return;
			url = URL.createObjectURL(data);
			setFile({ imageUrl, src: url });
		}).catch(() => {
			// The original URL remains usable when it can be displayed but not fetched as a blob.
		});
		return () => {
			active = false;
			if (url) URL.revokeObjectURL(url);
		};
	}, [imageUrl]);

	useLayoutEffect(() => {
		const stage = stageRef.current;
		if (zoomed && stage) {
			stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
			stage.scrollTop = (stage.scrollHeight - stage.clientHeight) / 2;
		}
	}, [zoomed, turns, currentImage]);

	const show = event => {
		event.currentTarget.focus({ preventScroll: true });
		setTurns(0);
		setZoomed(false);
		setImage(null);
		setExportState(state => state === "error" ? null : state);
		setOpen(true);
	};
	const close = () => setOpen(false);
	const toggleZoom = () => setZoomed(value => !value);
	const text = key => i18n.t(`media.${key}`);
	const ready = Boolean(currentImage?.width);

	const downloadRotated = async () => {
		if (exportState === "working") return;
		setExportState("working");
		try {
			const photo = imageRef.current;
			const { naturalWidth: width, naturalHeight: height } = photo;
			const canvas = document.createElement("canvas");
			canvas.width = sideways ? height : width;
			canvas.height = sideways ? width : height;
			const ctx = canvas.getContext("2d");
			ctx.translate(canvas.width / 2, canvas.height / 2);
			ctx.rotate(turns * Math.PI / 2);
			ctx.drawImage(photo, -width / 2, -height / 2, width, height);
			const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
			if (!blob) throw new Error("Could not encode rotated image");
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = "image-rotated.png";
			setTimeout(() => URL.revokeObjectURL(url), 60000);
			link.click();
			setExportState(null);
		} catch {
			setExportState("error");
		}
	};

	return (
		<>
			<ButtonBase className={classes.opener} aria-label={text("openPreview")} aria-haspopup="dialog" onClick={show}>
				<img className={classes.thumbnail} src={src} alt={text("image")} />
			</ButtonBase>
			<Dialog open={open} onClose={close} maxWidth={false} transitionDuration={0}
				classes={{ paper: classes.paper }} PaperProps={{ "aria-label": text("preview"), "aria-modal": true }}>
				<div ref={stageRef} className={classes.stage} tabIndex={zoomed ? 0 : -1}
					onPointerDown={event => {
						startedOutside.current = event.target.tagName !== "IMG";
						if (zoomed && !startedOutside.current && event.pointerType === "mouse" && event.button === 0) {
							event.target.setPointerCapture(event.pointerId);
						}
					}}
					onClick={event => {
						if (startedOutside.current && event.target.tagName !== "IMG") close();
					}}
					onPointerMove={zoomed ? event => {
						const stage = event.currentTarget;
						if (event.target.hasPointerCapture(event.pointerId)) stage.scrollBy(-event.movementX, -event.movementY);
					} : undefined}>
					{!ready && <div className={classes.status} role="status">{text(currentImage ? "imageError" : "imageLoading")}</div>}
					{!currentImage?.error && <div className={classes.frame} style={frameSize}>
						<img key={src} ref={imageRef} className={classes.image} src={src} alt={text("image")} draggable={false}
							onLoad={({ currentTarget: { naturalWidth: width, naturalHeight: height } }) => setImage({ src, width, height })}
							onError={() => setImage({ src, error: true })} onDoubleClick={ready ? toggleZoom : undefined}
							style={{ visibility: ready ? "visible" : "hidden", cursor: zoomed ? "grab" : "zoom-in",
								transform: `translate(-50%, -50%) rotate(${turns * 90}deg)`,
								maxWidth: zoomed ? "none" : sideways ? "100cqh" : "100cqw",
								maxHeight: zoomed ? "none" : sideways ? "100cqw" : "100cqh" }} />
					</div>}
				</div>
				<DialogActions className={classes.actions} disableSpacing>
					<Button className={classes.action} color="primary" disabled={!ready} onClick={() => setTurns(value => (value + 3) % 4)}
						startIcon={<RotateCcw size={16} aria-hidden="true" />}>{text("rotateLeft")}</Button>
					<Button className={classes.action} color="primary" disabled={!ready} onClick={() => setTurns(value => (value + 1) % 4)}
						startIcon={<RotateCw size={16} aria-hidden="true" />}>{text("rotateRight")}</Button>
					<Button className={classes.action} disabled={!ready} onClick={toggleZoom}>{text(zoomed ? "zoomOut" : "zoomIn")}</Button>
					<Button className={classes.action} component="a" href={src} download>{text("downloadOriginal")}</Button>
					{turns !== 0 && <Button className={classes.action} onClick={downloadRotated}
						aria-disabled={exportState === "working" || undefined} disabled={!ready}>
						{text(exportState === "working" ? "preparingDownload" : "downloadRotated")}
					</Button>}
					<Button className={classes.action} onClick={close}>{text("closePreview")}</Button>
					{turns !== 0 && exportState === "error" && <div className={classes.downloadError} role="alert">{text("downloadRotatedError")}</div>}
				</DialogActions>
			</Dialog>
		</>
	);
};

export default ModalImageCors;
