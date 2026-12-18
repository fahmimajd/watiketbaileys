import React, { useEffect, useRef, useState } from "react";
import { makeStyles } from "@material-ui/core/styles";
import Paper from "@material-ui/core/Paper";
import Table from "@material-ui/core/Table";
import TableCell from "@material-ui/core/TableCell";
import TableRow from "@material-ui/core/TableRow";
import Typography from "@material-ui/core/Typography";
import { i18n } from "../../translate/i18n";

const useStyles = makeStyles(theme => ({
  header: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: theme.spacing(3),
    marginBottom: theme.spacing(3),
    "& h1": { lineHeight: 1.3 },
  },
  scrollHint: {
    position: "absolute",
    insetBlockStart: "100%",
    insetInlineStart: 0,
    color: theme.palette.text.secondary,
    fontSize: theme.typography.caption.fontSize,
    lineHeight: 1,
  },
  actions: {
    marginInlineStart: "auto",
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: theme.spacing(2),
    minWidth: 0,
    "& .MuiTextField-root": { flex: "1 1 144px", maxWidth: 240 },
    "& .MuiInputAdornment-root": { color: theme.palette.text.secondary },
    [`@media ${theme.workspace.compact}`]: {
      marginInlineStart: 0,
      flexBasis: "100%",
      "& .MuiTextField-root": { flexBasis: "100%", maxWidth: "none" },
      "& .MuiButton-root": { minHeight: 44 },
    },
  },
  surface: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: "auto",
    "&:focus-visible": { outlineOffset: -2 },
    ...theme.scrollbarStyles,
    "&::-webkit-scrollbar-track": { background: theme.palette.background.default },
    "&::-webkit-scrollbar-thumb:hover": { backgroundColor: theme.palette.text.secondary },
  },
  table: {
    minWidth: 520,
    "& .MuiTableCell-root": { padding: theme.spacing(2, 3), overflowWrap: "anywhere" },
    "& .MuiTableCell-head": {
      background: theme.palette.background.default,
      color: theme.palette.text.secondary,
      fontSize: "0.75rem",
      fontWeight: 600,
    },
    "& .MuiTableBody-root .MuiTableRow-root:last-child td": { borderBottom: 0 },
    "& .MuiTableCell-body:first-child": { fontWeight: 600 },
    "& .MuiTableCell-root:last-child": { whiteSpace: "nowrap", width: 1 },
    "& .MuiTableCell-root[colspan]": { whiteSpace: "normal", width: "auto", paddingBlock: theme.spacing(5), fontWeight: 400 },
    "& .MuiAvatar-root": { width: 30, height: 30, background: theme.workspace.avatar, color: theme.palette.text.primary },
    "& .MuiIconButton-root": { minWidth: 32, minHeight: 32, color: theme.palette.text.secondary },
    "& .MuiIconButton-root.Mui-disabled": { color: theme.palette.action.disabled },
    [`@media ${theme.workspace.compact}`]: {
      "& .MuiIconButton-root": { minWidth: 44, minHeight: 44 },
      "& .MuiTableCell-root": { paddingInline: theme.spacing(2) },
    },
  },
  state: { color: theme.palette.text.secondary },
  error: { color: theme.workspace.error },
}));

export default function ManagementList({ title, actions, onScroll, loading, children }) {
  const classes = useStyles();
  const surfaceRef = useRef(null);
  const tableRef = useRef(null);
  const [hasHorizontalOverflow, setHasHorizontalOverflow] = useState(false);

  useEffect(() => {
    const surface = surfaceRef.current;
    const observer = new ResizeObserver(() => {
      setHasHorizontalOverflow(surface.scrollWidth > surface.clientWidth);
    });
    observer.observe(surface);
    observer.observe(tableRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <header className={classes.header}>
        <Typography component="h1" variant="h6" id="management-title">{title}</Typography>
        <div className={classes.actions}>{actions}</div>
        {hasHorizontalOverflow && (
          <Typography component="p" id="management-scroll-hint" className={classes.scrollHint}>
            {i18n.t("management.scrollHint")}
          </Typography>
        )}
      </header>
      <Paper ref={surfaceRef} className={classes.surface} variant="outlined" role="region" aria-labelledby="management-title"
        aria-describedby={hasHorizontalOverflow ? "management-scroll-hint" : undefined} tabIndex={0} onScroll={onScroll}>
        <Table ref={tableRef} className={classes.table} size="small" aria-labelledby="management-title" aria-busy={loading}>
          {children}
        </Table>
      </Paper>
    </>
  );
}

export function ManagementListState({ loading, error, empty, columns }) {
  const classes = useStyles();
  if (!loading && !error && !empty) return null;
  return (
    <TableRow>
      <TableCell colSpan={columns} className={error ? classes.error : classes.state}>
        <span role={error ? "alert" : "status"}>
          {i18n.t(error ? "management.loadError" : loading ? "management.loading" : "management.empty")}
        </span>
      </TableCell>
    </TableRow>
  );
}
