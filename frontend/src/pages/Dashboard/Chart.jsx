import React, { useState, useEffect, useRef } from "react";
import { makeStyles, useTheme } from "@material-ui/core/styles";
import Typography from "@material-ui/core/Typography";
import {
	BarChart,
	CartesianGrid,
	Bar,
	XAxis,
	YAxis,
	ResponsiveContainer,
} from "recharts";
import { startOfHour, parseISO, format } from "date-fns";

import { i18n } from "../../translate/i18n";

import useTickets from "../../hooks/useTickets";

const useStyles = makeStyles(theme => ({
	plot: { padding: theme.spacing(0, 2, 2), fontVariantNumeric: "tabular-nums" },
	state: { margin: 0, padding: theme.spacing(0, 4, 4), color: theme.palette.text.secondary },
	failed: { color: theme.workspace.error },
}));

const Chart = () => {
	const theme = useTheme();
	const classes = useStyles();

	const date = useRef(new Date().toISOString());
	const { tickets, loading, failed } = useTickets({ date: date.current });

	const [chartData, setChartData] = useState([
		{ time: "08:00", amount: 0 },
		{ time: "09:00", amount: 0 },
		{ time: "10:00", amount: 0 },
		{ time: "11:00", amount: 0 },
		{ time: "12:00", amount: 0 },
		{ time: "13:00", amount: 0 },
		{ time: "14:00", amount: 0 },
		{ time: "15:00", amount: 0 },
		{ time: "16:00", amount: 0 },
		{ time: "17:00", amount: 0 },
		{ time: "18:00", amount: 0 },
		{ time: "19:00", amount: 0 },
	]);

	useEffect(() => {
		setChartData(prevState => {
			let aux = [...prevState];

			aux.forEach(a => {
				tickets.forEach(ticket => {
					format(startOfHour(parseISO(ticket.createdAt)), "HH:mm") === a.time &&
						a.amount++;
				});
			});

			return aux;
		});
	}, [tickets]);

	const state = loading ? "chartLoading" : failed ? "chartError" : tickets.length ? null : "chartEmpty";
	const title = i18n.t("dashboard.charts.perDay.title");
	const color = theme.palette.text.secondary;
	return (
		<>
			<Typography component="h2" id="dashboard-hourly-title">
				{loading || failed ? title.trimEnd().replace(/:$/, "") : `${title}${tickets.length}`}
			</Typography>
			{state ? (
				<p role="status" className={`${classes.state} ${failed ? classes.failed : ""}`}>
					{i18n.t(`dashboard.states.${state}`)}
				</p>
			) : (
				<div className={classes.plot} role="img" aria-label={`${i18n.t("dashboard.charts.hourly")}: ${chartData.map(({ time, amount }) => `${time}, ${amount}`).join("; ")}`}>
					<ResponsiveContainer height={220}>
						<BarChart data={chartData} margin={{ top: 8, right: 12, bottom: 4, left: 0 }} maxBarSize={32}>
							<CartesianGrid vertical={false} stroke={theme.palette.divider} />
							<XAxis dataKey="time" tick={{ fill: color, fontSize: 12 }} minTickGap={12} axisLine={false} tickLine={false} />
							<YAxis width={48} allowDecimals={false} tick={{ fill: color, fontSize: 12 }} axisLine={false} tickLine={false} />
							<Bar dataKey="amount" fill={theme.palette.primary.main} isAnimationActive={false} />
						</BarChart>
					</ResponsiveContainer>
				</div>
			)}
		</>
	);
};

export default Chart;
