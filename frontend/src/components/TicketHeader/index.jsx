import React, { createContext, useLayoutEffect, useRef, useState } from "react";

import { Card, IconButton } from "@material-ui/core";
import { makeStyles } from "@material-ui/core/styles";
import TicketHeaderSkeleton from "../TicketHeaderSkeleton";
import { ArrowLeft } from "lucide-react";
import { useHistory } from "react-router-dom";
import { i18n } from "../../translate/i18n";

export const WideTicketHeaderContext = createContext(false);

const useStyles = makeStyles((theme) => ({
  ticketHeader: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: theme.spacing(1),
    rowGap: theme.spacing(0.5),
    flex: "none",
    padding: theme.spacing(1, 2),
    borderBottom: `1px solid ${theme.palette.divider}`,
  },
  wide: {
    flexWrap: "nowrap",
    padding: theme.spacing(1, 3),
    columnGap: theme.spacing(2),
  },
  back: { flexShrink: 0, width: 44, height: 44 },
}));

const TicketHeader = ({ loading, children }) => {
  const classes = useStyles();
  const history = useHistory();
  const headerRef = useRef(null);
  const actionBeforeResize = useRef(null);
  const [wide, setWide] = useState(false);

  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let previousWidthMode;
    const measure = () => {
      const nextWide = header.clientWidth >= 620;
      if (nextWide === previousWidthMode) return;
      previousWidthMode = nextWide;
      const focused = document.activeElement;
      actionBeforeResize.current = header.contains(focused) && focused.hasAttribute("data-responsive-ticket-action") ? focused : null;
      setWide(nextWide);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, [loading]);

  useLayoutEffect(() => {
    const previous = actionBeforeResize.current;
    actionBeforeResize.current = null;
    if (previous && !previous.isConnected && document.activeElement === document.body) {
      const next = wide ? "wide-transfer" : "actions";
      headerRef.current?.querySelector(`[data-responsive-ticket-action="${next}"]`)?.focus();
    }
  }, [wide]);

  const handleBack = () => {
    history.push("/tickets");
  };

  return (
    <>
      {loading ? (
        <TicketHeaderSkeleton />
      ) : (
        <Card
          ref={headerRef}
          square
          elevation={0}
          component="header"
          className={wide ? `${classes.ticketHeader} ${classes.wide}` : classes.ticketHeader}
        >
          <IconButton className={classes.back} aria-label={i18n.t("chat.backToInbox")} onClick={handleBack}>
            <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
          <WideTicketHeaderContext.Provider value={wide}>{children}</WideTicketHeaderContext.Provider>
        </Card>
      )}
    </>
  );
};

export default TicketHeader;
