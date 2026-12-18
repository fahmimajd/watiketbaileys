import React, { useState, useContext } from "react";
import { makeStyles, Typography, MenuItem, IconButton, Menu, Switch, useMediaQuery } from "@material-ui/core";
import { CircleUserRound, LogOut, Moon, Sun, UserRound } from "lucide-react";

import MainListItems from "./MainListItems";
import NotificationsPopOver from "../components/NotificationsPopOver";
import UserModal from "../components/UserModal";
import { AuthContext } from "../context/Auth/AuthContext";
import BackdropLoading from "../components/BackdropLoading";
import { i18n } from "../translate/i18n";
import useNoticePopover from "../hooks/useNoticePopover";
import { useThemeContext } from "../context/DarkMode";


const useStyles = makeStyles((theme) => ({
  root: {
    display: "grid",
    gridTemplate: "48px minmax(0, 1fr) / var(--workspace-rail-width) minmax(0, 1fr)",
    height: "100vh",
    "@supports (height: 100dvh)": { height: "100dvh" },
    [`@media ${theme.workspace.compact}`]: {
      height: "100%",
      gridTemplate: "44px 44px minmax(0, 1fr) / minmax(0, 1fr)",
    },
  },
  toolbar: {
    gridColumn: 2,
    gridRow: 1,
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(1),
    padding: theme.spacing(0, 3),
    background: theme.palette.background.paper,
    borderBottom: `1px solid ${theme.palette.divider}`,
    [`@media ${theme.workspace.compact}`]: {
      gridColumn: 1,
      padding: theme.spacing(0, 2),
      "& .MuiIconButton-root": { minWidth: 44, minHeight: 44 },
    },
  },
  title: {
    flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: theme.spacing(2),
    "& img": { flexShrink: 0, padding: 2, borderRadius: 5, background: "#F6F7F8" },
    "& span": { fontWeight: 700, lineHeight: 1.45 },
  },
  themeSwitch: {
    display: "flex", alignItems: "center", color: theme.palette.text.secondary,
    [`@media ${theme.workspace.compact}`]: {
      "& .MuiSwitch-root": { width: 44, height: 44, padding: "17px 9px" },
      "& .MuiSwitch-switchBase": { top: 10, left: 2 },
      "& .MuiSwitch-input": { top: -10, height: "calc(100% + 20px)" },
    },
  },
  accountAction: { gap: theme.spacing(2) },
  content: {
    gridColumn: 2,
    gridRow: 2,
    minWidth: 0,
    minHeight: 0,
    overflow: "auto",
    background: theme.palette.background.default,
    [`@media ${theme.workspace.compact}`]: { gridColumn: 1, gridRow: 3 },
  },
  skip: {
    position: "fixed",
    left: theme.spacing(2),
    top: theme.spacing(2),
    zIndex: theme.zIndex.tooltip,
    padding: theme.spacing(2, 3),
    borderRadius: theme.shape.borderRadius,
    background: theme.palette.background.paper,
    color: theme.palette.text.primary,
    "&:not(:focus)": { clipPath: "inset(50%)" },
  },
}));

const LoggedInLayout = ({ children }) => {
  const classes = useStyles();
  const narrow = useMediaQuery("(max-width: 1279.95px)", { noSsr: true });
  const [sidebarExpanded, setSidebarExpanded] = useState(null);
  const expanded = sidebarExpanded ?? !narrow;
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const noticeMenu = useNoticePopover();
  const { handleLogout, loading, user } = useContext(AuthContext);
  const { darkMode, toggleTheme } = useThemeContext();

  const handleMenu = (event) => {
    setAnchorEl(event.currentTarget);
    setMenuOpen(true);
  };

  const handleCloseMenu = () => {
    setAnchorEl(null);
    setMenuOpen(false);
  };

  const handleOpenUserModal = () => {
    setUserModalOpen(true);
    handleCloseMenu();
  };

  const handleClickLogout = () => {
    handleCloseMenu();
    handleLogout();
  };

  if (loading) {
    return <BackdropLoading />;
  }

  return (
    <div className={classes.root} style={{ "--workspace-rail-width": expanded ? "192px" : "60px" }}>
      <a className={classes.skip} href="#workspace-content">{i18n.t("mainDrawer.skip")}</a>
      <UserModal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        userId={user?.id}
      />
      <header className={classes.toolbar}>
        <div className={classes.title}>
          <img src="/sapuan.svg" width="24" height="24" alt="" />
          <Typography component="span" noWrap color="inherit">Lawet Kebumen</Typography>
        </div>
        <div className={classes.themeSwitch}>
          {darkMode ? <Sun size={16} strokeWidth={1.75} aria-hidden="true" /> : <Moon size={16} strokeWidth={1.75} aria-hidden="true" />}
          <Switch
            checked={darkMode}
            onChange={toggleTheme}
            color="primary"
            size="small"
            inputProps={{ "aria-label": i18n.t("mainDrawer.appBar.darkMode"), role: "switch" }}
          />
        </div>
        {user.id && <NotificationsPopOver />}

          <div>
            <IconButton
              aria-label={i18n.t("mainDrawer.appBar.account")}
              aria-controls={menuOpen ? "menu-appbar" : undefined}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={handleMenu}
            >
              <CircleUserRound size={16} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
            <Menu
              {...noticeMenu}
              id="menu-appbar"
              anchorEl={anchorEl}
              getContentAnchorEl={null}
              anchorOrigin={{
                vertical: "bottom",
                horizontal: "right",
              }}
              transformOrigin={{
                vertical: "top",
                horizontal: "right",
              }}
              open={menuOpen}
              onClose={handleCloseMenu}
            >
              <MenuItem className={classes.accountAction} onClick={handleOpenUserModal}>
                <UserRound size={16} strokeWidth={1.75} aria-hidden="true" />
                {i18n.t("mainDrawer.appBar.user.profile")}
              </MenuItem>
              <MenuItem className={classes.accountAction} onClick={handleClickLogout}>
                <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                {i18n.t("mainDrawer.appBar.user.logout")}
              </MenuItem>
            </Menu>
          </div>
      </header>
      <MainListItems expanded={expanded} onToggle={() => setSidebarExpanded(!expanded)} />
      <main className={classes.content} id="workspace-content" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
};

export default LoggedInLayout;
