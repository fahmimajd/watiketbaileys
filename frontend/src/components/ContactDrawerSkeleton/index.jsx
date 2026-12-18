import React from "react";
import Skeleton from "@material-ui/lab/Skeleton";

const ContactDrawerSkeleton = ({ classes }) => {
	return (
		<div className={classes.content}>
			<div className={classes.contactHeader}>
				<Skeleton
					animation="wave"
					variant="circle"
					width={48}
					height={48}
					className={classes.contactAvatar}
				/>
				<Skeleton animation="wave" height={25} width={90} />
				<Skeleton animation="wave" height={25} width={80} />
				<Skeleton animation="wave" height={25} width={80} />
			</div>
			<div className={classes.contactDetails}>
				<Skeleton animation="wave" height={20} width={90} />
				<Skeleton animation="wave" height={20} width={160} />
				<Skeleton animation="wave" height={20} width={140} />
			</div>
		</div>
	);
};

export default ContactDrawerSkeleton;
