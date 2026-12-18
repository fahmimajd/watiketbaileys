import React from "react";

import ListItem from "@material-ui/core/ListItem";
import { makeStyles } from "@material-ui/core/styles";
import Skeleton from "@material-ui/lab/Skeleton";

const useStyles = makeStyles(theme => ({
	row: {
		minHeight: 57,
		gap: theme.spacing(2),
		padding: theme.spacing(1, 3),
		borderBottom: `1px solid ${theme.palette.divider}`,
	},
	lines: { display: "grid", gap: 4, width: "64%" },
}));

const TicketsSkeleton = () => {
	const classes = useStyles();
	return (
		<>
			{[56, 76, 64].map(width => (
				<ListItem key={width} className={classes.row} aria-hidden="true">
					<Skeleton variant="circle" width={30} height={30} animation={false} />
					<div className={classes.lines}>
						<Skeleton variant="rect" width={`${width}%`} height={8} animation={false} />
						<Skeleton variant="rect" height={6} animation={false} />
						<Skeleton variant="rect" width="46%" height={5} animation={false} />
					</div>
				</ListItem>
			))}
		</>
	);
};

export default TicketsSkeleton;
