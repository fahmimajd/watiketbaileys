import React from "react";

import Backdrop from "@material-ui/core/Backdrop";
import CircularProgress from "@material-ui/core/CircularProgress";
import { makeStyles } from "@material-ui/core/styles";

const useStyles = makeStyles(theme => ({
	backdrop: {
		zIndex: theme.zIndex.drawer + 1,
		color: "#fff",
	},
	message: {
		marginInlineStart: theme.spacing(2),
		padding: theme.spacing(1, 2),
		borderRadius: theme.shape.borderRadius,
		background: theme.palette.background.paper,
		color: theme.palette.text.primary,
		...theme.typography.body1,
	},
}));

const BackdropLoading = ({ message }) => {
	const classes = useStyles();
	return (
		<Backdrop className={classes.backdrop} open={true}>
			<CircularProgress color="inherit" />
			{message && <span className={classes.message}>{message}</span>}
		</Backdrop>
	);
};

export default BackdropLoading;
