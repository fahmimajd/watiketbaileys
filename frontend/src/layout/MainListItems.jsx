import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { NavLink, useHistory } from "react-router-dom";
import { Badge, Button, Divider, Modal, Paper, Tooltip, makeStyles, useMediaQuery, useTheme } from "@material-ui/core";
import { BookUser, Cable, Inbox, LayoutDashboard, Menu, MessagesSquare, Network, PanelLeftClose, PanelLeftOpen, Settings, UsersRound, X } from "lucide-react";

import { i18n } from "../translate/i18n";
import { WhatsAppsContext } from "../context/WhatsApp/WhatsAppsContext";
import { AuthContext } from "../context/Auth/AuthContext";
import { Can } from "../components/Can";

const useStyles = makeStyles((theme) => ({
  rail: {
    gridColumn: 1,
    gridRow: "1 / -1",
    display: "flex",
    flexDirection: "column",
    gap: theme.spacing(1),
    padding: theme.spacing(2),
    borderRight: `1px solid ${theme.palette.divider}`,
    overflow: "auto",
    backgroundColor: theme.workspace.rail,
    color: theme.workspace.railText,
  },
  collapsed: {
    alignItems: "center",
    "& a, & button": { justifyContent: "center", width: 40, paddingInline: 0 },
    "& [data-nav-label]": { display: "none" },
    "& hr": { width: 24 },
  },
  desktopToggle: {
    justifyContent: "flex-start",
    gap: theme.spacing(3),
    color: theme.palette.text.secondary,
    minWidth: 0,
    minHeight: 36,
    marginBottom: theme.spacing(2),
    textTransform: "none",
  },
  menuBar: {
    gridRow: 2,
    display: "flex",
    alignItems: "center",
    paddingInline: theme.spacing(2),
    backgroundColor: theme.workspace.rail,
    color: theme.workspace.railText,
  },
  menuButton: {
    minHeight: 44,
    color: "inherit",
    textTransform: "none",
    "&:focus-visible": { outlineColor: theme.workspace.railAccent },
  },
  drawer: {
    display: "flex",
    flexDirection: "column",
    width: "min(280px, 100%)",
    height: "100%",
    backgroundColor: theme.workspace.rail,
    color: theme.workspace.railText,
    "&:focus-visible": { outlineColor: theme.workspace.railAccent },
    "& > button": { alignSelf: "flex-start", margin: theme.spacing(2, 3) },
  },
  destinations: {
    display: "flex",
    flexDirection: "column",
    gap: theme.spacing(1),
    padding: theme.spacing(1, 3, 3),
    overflowY: "auto",
    "& a": {
      display: "flex",
      alignItems: "center",
      gap: theme.spacing(3),
      padding: theme.spacing(2, 3),
      minHeight: 44,
      width: "100%",
      height: "auto",
      textDecoration: "none",
      overflowWrap: "anywhere",
    },
    "& hr": { width: "100%" },
  },
  link: {
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(3),
    paddingInline: theme.spacing(3),
    textDecoration: "none",
    position: "relative",
    flex: "0 0 auto",
    minHeight: 40,
    minWidth: 0,
    fontSize: "0.875rem",
    lineHeight: 1.45,
    "& svg": { flexShrink: 0 },
    "& [data-nav-label]": { minWidth: 0, overflowWrap: "anywhere" },
    borderRadius: theme.shape.borderRadius,
    color: "inherit",
    "&:hover, &[aria-current=page]": { backgroundColor: theme.workspace.railSelected },
    "&[aria-current=page]": {
      color: theme.workspace.railAccent,
      "&::before": {
        content: '""',
        position: "absolute",
        left: 0,
        width: 2,
        height: 16,
        backgroundColor: "currentColor",
      },
    },
    "&:focus-visible": { outlineColor: theme.workspace.railAccent },
  },
  divider: {
    flexShrink: 0,
    margin: theme.spacing(2, 0),
    backgroundColor: theme.palette.divider,
  },
}));

function ListItemLink({ icon: Icon, primary, to, className, labeled, warning }) {
  const icon = <Icon size={18} strokeWidth={1.75} aria-hidden="true" />;
  return (
    <Tooltip title={labeled ? "" : primary} placement="right" enterDelay={350}>
      <NavLink to={to} exact={to === "/"} aria-label={primary} className={className}>
        {warning ? <Badge badgeContent="!" color="error">{icon}</Badge> : icon}
        <span data-nav-label>{primary}</span>
      </NavLink>
    </Tooltip>
  );
}

const MainListItems = ({ expanded, onToggle }) => {
  const classes = useStyles();
  const compact = useMediaQuery(useTheme().workspace.compact);
  const history = useHistory();
  const [open, setOpen] = useState(false);
  const opener = useRef(null);
  const rail = useRef(null);
  const restore = useRef(false);
  const attachRail = useCallback(node => {
    if (!node && rail.current?.contains(document.activeElement)) restore.current = true;
    rail.current = node;
  }, []);
  const navLabel = i18n.t("mainDrawer.navigation");
  const toggleLabel = i18n.t(expanded ? "mainDrawer.collapseNavigation" : "mainDrawer.expandNavigation");
  const ToggleIcon = expanded ? PanelLeftClose : PanelLeftOpen;
  const closeDrawer = () => {
    restore.current = true;
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    if (!compact) closeDrawer();
    else return history.listen(closeDrawer);
  }, [compact, history, open]);

  useEffect(() => {
    if (open || !restore.current) return;
    const frame = requestAnimationFrame(() => {
      restore.current = false;
      (opener.current || rail.current?.querySelector('[aria-current="page"]') || rail.current?.querySelector('a'))?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, compact]);
  const { whatsApps } = useContext(WhatsAppsContext);
  const { user } = useContext(AuthContext);
  const [connectionWarning, setConnectionWarning] = useState(false);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setConnectionWarning(whatsApps.some(({ status }) =>
        ["qrcode", "PAIRING", "DISCONNECTED", "TIMEOUT", "OPENING"].includes(status)
      ));
    }, 2000);
    return () => clearTimeout(delayDebounceFn);
  }, [whatsApps]);

  const destinations = (
    <nav ref={compact ? undefined : attachRail} id={compact ? undefined : "workspace-navigation"}
      className={compact ? classes.destinations : `${classes.rail}${expanded ? "" : ` ${classes.collapsed}`}`} aria-label={navLabel}>
      {!compact && (
        <Tooltip title={expanded ? "" : toggleLabel} placement="right" enterDelay={350}>
          <Button className={classes.desktopToggle} aria-label={toggleLabel} aria-expanded={expanded}
            aria-controls="workspace-navigation" data-sidebar-toggle onClick={onToggle}>
            <ToggleIcon size={16} strokeWidth={1.75} aria-hidden="true" />
            <span data-nav-label>{toggleLabel}</span>
          </Button>
        </Tooltip>
      )}
      <ListItemLink
        labeled={compact || expanded}
        className={classes.link}
        to="/"
        primary={i18n.t("mainDrawer.listItems.dashboard")}
        icon={LayoutDashboard}
      />
      <ListItemLink
        labeled={compact || expanded}
        className={classes.link}
        to="/connections"
        primary={i18n.t("mainDrawer.listItems.connections")}
        icon={Cable}
        warning={connectionWarning}
      />
      <ListItemLink
        labeled={compact || expanded}
        className={classes.link}
        to="/tickets"
        primary={i18n.t("mainDrawer.listItems.tickets")}
        icon={Inbox}
      />

      <ListItemLink
        labeled={compact || expanded}
        className={classes.link}
        to="/contacts"
        primary={i18n.t("mainDrawer.listItems.contacts")}
        icon={BookUser}
      />
      <ListItemLink
        labeled={compact || expanded}
        className={classes.link}
        to="/quickAnswers"
        primary={i18n.t("mainDrawer.listItems.quickAnswers")}
        icon={MessagesSquare}
      />
      <Can
        role={user.profile}
        perform="drawer-admin-items:view"
        yes={() => (
          <>
            <Divider className={classes.divider} />
            <ListItemLink
              labeled={compact || expanded}
              className={classes.link}
              to="/users"
              primary={i18n.t("mainDrawer.listItems.users")}
              icon={UsersRound}
            />
            <ListItemLink
              labeled={compact || expanded}
              className={classes.link}
              to="/queues"
              primary={i18n.t("mainDrawer.listItems.queues")}
              icon={Network}
            />
            <ListItemLink
              labeled={compact || expanded}
              className={classes.link}
              to="/settings"
              primary={i18n.t("mainDrawer.listItems.settings")}
              icon={Settings}
            />
          </>
        )}
      />
    </nav>
  );

  if (!compact) return destinations;
  return (
    <div className={classes.menuBar}>
      <Button
        ref={opener}
        className={classes.menuButton}
        startIcon={<Menu size={18} strokeWidth={1.75} aria-hidden="true" />}
        aria-haspopup="dialog"
        aria-controls="workspace-navigation"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {i18n.t("mainDrawer.menu")}
      </Button>
      <Modal open={open} onClose={closeDrawer} disableRestoreFocus>
        <Paper id="workspace-navigation" className={classes.drawer} square role="dialog" aria-modal="true" aria-label={navLabel}>
          <Button autoFocus className={classes.menuButton} startIcon={<X size={18} strokeWidth={1.75} aria-hidden="true" />} onClick={closeDrawer}>
            {i18n.t("mainDrawer.closeNavigation")}
          </Button>
          {destinations}
        </Paper>
      </Modal>
    </div>
  );
};

export default MainListItems;
