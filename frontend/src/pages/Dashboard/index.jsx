import React, { useContext } from "react"
import { format, formatDistanceToNow } from "date-fns"
import { id as idLocale } from "date-fns/locale"

import { makeStyles } from "@material-ui/core/styles"
import Typography from "@material-ui/core/Typography"
import Table from "@material-ui/core/Table"
import TableBody from "@material-ui/core/TableBody"
import TableCell from "@material-ui/core/TableCell"
import TableHead from "@material-ui/core/TableHead"
import TableRow from "@material-ui/core/TableRow"
import { CircleCheck, Hourglass, Inbox } from "lucide-react"

import useTickets from "../../hooks/useTickets"
import useDashboardMetrics from "../../hooks/useDashboardMetrics"

import { AuthContext } from "../../context/Auth/AuthContext"

import { i18n } from "../../translate/i18n"

import Chart from "./Chart"

const useStyles = makeStyles(theme => ({
	container: {
		maxWidth: 1200,
		margin: "0 auto",
		padding: theme.spacing(6, 6, 8),
		color: theme.palette.text.primary,
		[`@media ${theme.workspace.compact}`]: { padding: theme.spacing(4, 3, 6) },
	},
	title: { margin: theme.spacing(0, 0, 4) },
	strip: {
		display: "grid",
		gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
		margin: theme.spacing(0, 0, 4),
		border: `1px solid ${theme.palette.divider}`,
		borderRadius: theme.shape.borderRadius,
		background: theme.palette.background.paper,
	},
	metric: {
		minWidth: 0,
		padding: theme.spacing(3, 4),
		"& + &": { borderInlineStart: `1px solid ${theme.palette.divider}` },
		"& dt": { display: "flex", alignItems: "center", flexWrap: "wrap", gap: theme.spacing(1.5), color: theme.palette.text.secondary },
		"& dd": { margin: theme.spacing(1, 0, 0), overflowWrap: "anywhere" },
		[`@media ${theme.workspace.compact}`]: { padding: theme.spacing(2, 2.5) },
	},
	value: { fontWeight: 600, fontSize: "1.5rem", lineHeight: 1.25, fontVariantNumeric: "tabular-nums" },
	section: {
		marginTop: theme.spacing(4),
		border: `1px solid ${theme.palette.divider}`,
		borderRadius: theme.shape.borderRadius,
		background: theme.palette.background.paper,
		"& h2": { margin: 0, padding: theme.spacing(3, 4), fontSize: "1rem", fontWeight: 600 },
	},
	state: { margin: 0, padding: theme.spacing(0, 4, 4) },
	muted: { color: theme.palette.text.secondary },
	failed: { color: theme.workspace.error },
	tableScroll: { overflowX: "auto", ...theme.scrollbarStyles },
	table: {
		tableLayout: "fixed",
		minWidth: 640,
		fontVariantNumeric: "tabular-nums",
		"& .MuiTableCell-root": { padding: theme.spacing(2, 4), borderColor: theme.palette.divider },
		"& thead th": { borderTop: `1px solid ${theme.palette.divider}`, color: theme.palette.text.secondary, lineHeight: 1.35, fontWeight: 600 },
		"& tbody tr:last-child > *": { borderBottom: 0 },
		"& thead th:first-child": { width: "36%" },
		"& thead th:last-child": { width: "20%" },
	},
	identity: {
		textAlign: "start",
		overflowWrap: "anywhere",
		"& strong, & small": { display: "block" },
		"& strong": { fontWeight: 600 },
		"& small": { fontSize: "0.75rem", color: theme.palette.text.secondary },
	},
}))

const formatLastActive = (date) => {
	if (!date) return "—"
	const d = new Date(date)
	if (isNaN(d.getTime())) return "—"
	const now = new Date()
	const diffMs = now - d
	const diffHours = diffMs / (1000 * 60 * 60)
	if (diffHours < 1) {
		return formatDistanceToNow(d, { addSuffix: true, locale: idLocale })
	}
	if (diffHours < 24) {
		return formatDistanceToNow(d, { addSuffix: true, locale: idLocale })
	}
	return format(d, "dd MMM HH:mm", { locale: idLocale })
}

const DashboardMetric = ({ classes, icon: Icon, label, result: { count, loading, failed } }) => (
	<div className={classes.metric}>
		<dt><Icon size={16} strokeWidth={1.75} aria-hidden="true" />{label}</dt>
		<dd role="status" className={loading ? classes.muted : failed ? classes.failed : classes.value}>
			{loading ? i18n.t("dashboard.states.countLoading") : failed ? i18n.t("dashboard.states.countError") : count}
		</dd>
	</div>
)

const Dashboard = () => {
	const classes = useStyles()
	const { user } = useContext(AuthContext)
	const scope = {
		showAll: "true",
		withUnreadMessages: "false",
		queueIds: JSON.stringify(user.queues?.map(q => q.id) ?? []),
	}
	const open = useTickets({ ...scope, status: "open" })
	const pending = useTickets({ ...scope, status: "pending" })
	const closed = useTickets({ ...scope, status: "closed" })
	const { operators, loading, failed } = useDashboardMetrics()
	const operatorState = loading ? "operatorsLoading" : failed ? "operatorsError" : operators.length ? null : "operatorsEmpty"

	return (
		<div className={classes.container}>
			<Typography component="h1" variant="h5" className={classes.title}>{i18n.t("mainDrawer.listItems.dashboard")}</Typography>
			<dl className={classes.strip}>
				<DashboardMetric classes={classes} icon={Inbox} label={i18n.t("dashboard.messages.inAttendance.title")} result={open} />
				<DashboardMetric classes={classes} icon={Hourglass} label={i18n.t("dashboard.messages.waiting.title")} result={pending} />
				<DashboardMetric classes={classes} icon={CircleCheck} label={i18n.t("dashboard.messages.closed.title")} result={closed} />
			</dl>
			<section className={classes.section} aria-labelledby="dashboard-hourly-title">
				<Chart />
			</section>
			<section className={classes.section} aria-labelledby="dashboard-operators-title">
				<Typography component="h2" id="dashboard-operators-title">{i18n.t("dashboard.operators.title")}</Typography>
				{operatorState ? (
					<p role="status" className={`${classes.state} ${failed ? classes.failed : classes.muted}`}>
						{i18n.t(`dashboard.states.${operatorState}`)}
					</p>
				) : (
					<div className={classes.tableScroll} role="region" aria-labelledby="dashboard-operators-title" tabIndex={0}>
						<Table size="small" className={classes.table} aria-labelledby="dashboard-operators-title">
							<TableHead>
								<TableRow>
									<TableCell scope="col">{i18n.t("dashboard.operators.name")}</TableCell>
									{["open", "pending", "closed", "total", "lastActive"].map(key => (
										<TableCell key={key} scope="col" align="right">{i18n.t(`dashboard.operators.${key}`)}</TableCell>
									))}
								</TableRow>
							</TableHead>
							<TableBody>
								{operators.map(op => (
									<TableRow key={op.id}>
										<TableCell component="th" scope="row" className={classes.identity}>
											<strong>{op.name}</strong>
											<small>{op.email || "—"}</small>
										</TableCell>
										<TableCell align="right">{op.openTickets > 0 ? op.openTickets : 0}</TableCell>
										<TableCell align="right">{op.pendingTickets > 0 ? op.pendingTickets : 0}</TableCell>
										<TableCell align="right">{op.closedTickets > 0 ? op.closedTickets : 0}</TableCell>
										<TableCell align="right"><strong>{op.totalTickets}</strong></TableCell>
										<TableCell align="right" className={classes.muted}>{formatLastActive(op.lastActive || op.lastMessageAt)}</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				)}
			</section>
		</div>
	)
}

export default Dashboard
