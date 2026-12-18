import React from "react";

import MenuItem from "@material-ui/core/MenuItem";
import FormControl from "@material-ui/core/FormControl";
import Select from "@material-ui/core/Select";
import { Checkbox, ListItemText, makeStyles } from "@material-ui/core";
import { ChevronsUpDown } from "lucide-react";
import useNoticePopover from "../../hooks/useNoticePopover";
import { i18n } from "../../translate/i18n";

const useStyles = makeStyles(theme => ({
	control: {
		flexShrink: 0,
		"& .MuiSelect-outlined": {
			display: "flex",
			alignItems: "center",
			boxSizing: "border-box",
			minHeight: 30,
			padding: theme.spacing(0, 7, 0, 2),
			fontSize: "0.75rem",
		},
		"& .MuiSelect-icon": { top: "calc(50% - 8px)", right: 6 },
		[`@media ${theme.workspace.compact}`]: { "& .MuiSelect-outlined": { minHeight: 44 } },
	},
}));

function QueueIndicator({ className }) {
	return <ChevronsUpDown className={className} size={16} strokeWidth={1.75} aria-hidden="true" />;
}

const TicketsQueueSelect = ({
	userQueues,
	selectedQueueIds = [],
	onChange,
}) => {
	const classes = useStyles();
	const noticeMenu = useNoticePopover();
	const handleChange = e => {
		onChange(e.target.value);
	};

	return (
			<FormControl className={classes.control}>
				<Select
					multiple
					displayEmpty
					variant="outlined"
					value={selectedQueueIds}
					IconComponent={QueueIndicator}
					SelectDisplayProps={{ "aria-label": i18n.t("ticketsQueueSelect.placeholder") }}
					onChange={handleChange}
					MenuProps={{
						...noticeMenu,
						anchorOrigin: {
							vertical: "bottom",
							horizontal: "left",
						},
						transformOrigin: {
							vertical: "top",
							horizontal: "left",
						},
						getContentAnchorEl: null,
					}}
					renderValue={() => i18n.t("ticketsQueueSelect.placeholder")}
				>
					{userQueues?.length > 0 &&
						userQueues.map(queue => (
							<MenuItem dense key={queue.id} value={queue.id}>
								<Checkbox
									style={{
										color: queue.color,
									}}
									size="small"
									color="primary"
									checked={selectedQueueIds.indexOf(queue.id) > -1}
								/>
								<ListItemText primary={queue.name} />
							</MenuItem>
						))}
				</Select>
			</FormControl>
	);
};

export default TicketsQueueSelect;
