import React, { lazy, Suspense, useContext, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BrowserRouter, Switch } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { Box, Button, Typography, useMediaQuery, useTheme } from "@material-ui/core";

import LoggedInLayout from "../layout";
import Tickets from "../pages/Tickets/";
import Signup from "../pages/Signup/";
import Login from "../pages/Login/";
import { AuthContext, AuthProvider } from "../context/Auth/AuthContext";
import { WhatsAppsProvider } from "../context/WhatsApp/WhatsAppsContext";
import { ThemeProvider } from "../context/DarkMode";
import { i18n } from "../translate/i18n";
import Route from "./Route";

const RouteLoadError = () => (
  <Box data-route-load-error p={3}>
    <Typography role="alert">{i18n.t("routeLoad.error")}</Typography>
    <Button variant="outlined" onClick={() => window.location.reload()}>{i18n.t("routeLoad.reload")}</Button>
  </Box>
);

const deferPage = load => {
  const Page = lazy(() => load().catch(() => ({ default: RouteLoadError })));
  return props => (
    <Suspense fallback={<Box p={3} role="status">{i18n.t("routeLoad.loading")}</Box>}>
      <Page {...props} />
    </Suspense>
  );
};

const Dashboard = deferPage(() => import("../pages/Dashboard"));
const Connections = deferPage(() => import("../pages/Connections"));
const Settings = deferPage(() => import("../pages/Settings"));
const Users = deferPage(() => import("../pages/Users"));
const Contacts = deferPage(() => import("../pages/Contacts"));
const QuickAnswers = deferPage(() => import("../pages/QuickAnswers"));
const Queues = deferPage(() => import("../pages/Queues"));

const toastIcons = { error: CircleAlert, success: CircleCheck, info: Info, warning: TriangleAlert };

const renderToastClose = ({ closeToast, type }) => {
  const SeverityIcon = toastIcons[type];
  return (
    <>
      {SeverityIcon && <SeverityIcon className="workspace-toast-severity" size={16} strokeWidth={1.75} aria-hidden="true" />}
      <button type="button" className={`Toastify__close-button Toastify__close-button--${type}`}
        aria-label={i18n.t("toast.close")} onFocus={event => {
          const button = event.currentTarget;
          if (button.closest("[data-workspace-toasts]")?.dataset.compact === "true") {
            button.scrollIntoView({ block: "center" });
          }
        }} onClick={event => {
          event.stopPropagation();
          closeToast(event);
        }}>
        <X size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </>
  );
};

const WorkspaceToasts = () => {
  const compact = useMediaQuery(useTheme().workspace.compact);
  const home = useRef(null);
  const [host] = useState(() => document.createElement("div"));

  useLayoutEffect(() => {
    host.dataset.workspaceToasts = "";
    host.dataset.compact = compact;
    const activeModal = 'body > [role="presentation"]:not([aria-hidden="true"])';
    const place = () => {
      const modals = compact && document.querySelectorAll(activeModal);
      const target = modals?.[modals.length - 1]?.querySelector(':scope > .MuiPopover-paper, [role="dialog"]') || home.current;
      if (host.parentNode !== target) target.prepend(host);
    };
    if (!compact) {
      place();
      return;
    }
    // Move the host, not the Toastify instance, to keep timers and focus containment intact.
    const observer = new MutationObserver(() => observe());
    const observe = () => {
      observer.disconnect();
      observer.observe(document.body, { childList: true });
      for (const modal of document.body.children) {
        if (modal.getAttribute("role") === "presentation") {
          observer.observe(modal, { attributes: true, attributeFilter: ["aria-hidden"] });
        }
      }
      place();
    };
    const forwardEscape = event => {
      if (event.key !== "Escape") return;
      const modal = host.closest(activeModal);
      if (!modal) return;
      // Portal events follow the Routes tree, not the active MUI modal's React tree.
      event.stopPropagation();
      modal.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    };
    host.addEventListener("keydown", forwardEscape);
    observe();
    return () => {
      host.removeEventListener("keydown", forwardEscape);
      observer.disconnect();
    };
  }, [compact, host]);

  useLayoutEffect(() => () => host.remove(), [host]);

  return <div ref={home}>{createPortal(<ToastContainer autoClose={3000} closeButton={renderToastClose} />, host)}</div>;
};

const PrivateWorkspace = ({ children }) => {
  const { sessionId } = useContext(AuthContext);
  return <WhatsAppsProvider key={sessionId}><LoggedInLayout>{children}</LoggedInLayout></WhatsAppsProvider>;
};

const Routes = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <WorkspaceToasts />
          <Switch>
            <Route exact path="/login" component={Login} loadingMessage={i18n.t("login.buttons.submitting")} />
            <Route exact path="/signup" component={Signup} />
            <PrivateWorkspace>
              <Route exact path="/" component={Dashboard} isPrivate />
              <Route exact path="/tickets/:ticketId?" component={Tickets} isPrivate />
              <Route exact path="/connections" component={Connections} isPrivate />
              <Route exact path="/contacts" component={Contacts} isPrivate />
              <Route exact path="/users" component={Users} isPrivate />
              <Route exact path="/quickAnswers" component={QuickAnswers} isPrivate />
              <Route exact path="/Settings" component={Settings} isPrivate />
              <Route exact path="/Queues" component={Queues} isPrivate />
            </PrivateWorkspace>
          </Switch>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default Routes;
