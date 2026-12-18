import React, { useContext, useEffect, useRef, useState } from "react";
import { makeStyles } from "@material-ui/core/styles";
import Paper from "@material-ui/core/Paper";
import { Plus, Search } from "lucide-react";
import InputBase from "@material-ui/core/InputBase";
import Tabs from "@material-ui/core/Tabs";
import Tab from "@material-ui/core/Tab";
import FormControlLabel from "@material-ui/core/FormControlLabel";
import Switch from "@material-ui/core/Switch";
import NewTicketModal from "../NewTicketModal";
import TicketsList from "../TicketsList";
import TabPanel from "../TabPanel";
import { i18n } from "../../translate/i18n";
import { AuthContext } from "../../context/Auth/AuthContext";
import { Can } from "../Can";
import TicketsQueueSelect from "../TicketsQueueSelect";
import { Button, Typography } from "@material-ui/core";

const useStyles = makeStyles((theme) => ({
  ticketsWrapper: {
    display: "flex",
    flex: 1,
    minHeight: 0,
    flexDirection: "column",
    overflow: "hidden",
  },
  title: { flex: "1 0 auto", fontSize: "1.0625rem", lineHeight: 1.25 },
  tabBar: {
    minHeight: 28,
    flexShrink: 0,
    borderBottom: `1px solid ${theme.palette.divider}`,
    [`@media ${theme.workspace.compact}`]: { minHeight: 45 },
  },
  subTabs: {
    backgroundColor: theme.palette.background.default,
    "& .MuiTabs-indicator": { display: "none" },
    "& .MuiTab-root.Mui-selected": { backgroundColor: theme.palette.action.selected },
  },
  tab: {
    minWidth: 0,
    minHeight: 27,
    padding: theme.spacing(0, 2),
    fontSize: "0.8125rem",
    lineHeight: 1.45,
    textTransform: "none",
    "& .MuiTab-wrapper": { flexDirection: "row", gap: theme.spacing(1.5) },
    "&.Mui-selected": { color: theme.palette.text.primary, fontWeight: 600 },
    [`@media ${theme.workspace.compact}`]: { minHeight: 44 },
  },
  ticketOptionsBox: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: theme.spacing(1.5),
    padding: theme.spacing(0.5, 3),
    flexShrink: 0,
    "& .MuiFormControlLabel-root": { margin: 0, minHeight: 30 },
    "& .MuiFormControlLabel-label": { fontSize: "0.75rem", lineHeight: 1.45 },
    [`@media ${theme.workspace.compact}`]: {
      paddingBlock: theme.spacing(1),
      "& .MuiFormControlLabel-root": { minHeight: 44 },
    },
  },
  searchWrapper: {
    margin: theme.spacing(2, 3),
    flexShrink: 0,
    minWidth: 0,
    display: "flex",
    alignItems: "center",
    minHeight: 36,
    gap: theme.spacing(1),
    padding: theme.spacing(0, 2),
    background: theme.palette.background.default,
    border: `1px solid ${theme.workspace.controlBorder}`,
    borderRadius: theme.shape.borderRadius,
    "&:focus-within": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
    [`@media ${theme.workspace.compact}`]: { minHeight: 44 },
  },
  searchIcon: { color: theme.palette.text.secondary },
  searchInput: { flex: 1, minWidth: 0, fontSize: "0.8125rem" },
  newTicket: {
    flexShrink: 0, minWidth: 44, minHeight: 30, padding: theme.spacing(0, 1.5),
    "& .MuiButton-label": { gap: theme.spacing(1) },
    [`@media ${theme.workspace.compact}`]: { minHeight: 44 },
  },
  count: {
    minWidth: 20,
    padding: theme.spacing(0, 1),
    borderRadius: 4,
    background: theme.palette.action.selected,
    color: theme.palette.text.primary,
    fontSize: "0.6875rem",
    lineHeight: "18px",
    fontVariantNumeric: "tabular-nums",
  },
}));

const TicketsManager = () => {
  const classes = useStyles();
  const [searchParam, setSearchParam] = useState("");
  const [tab, setTab] = useState("open");
  const [tabOpen, setTabOpen] = useState("open");
  const [newTicketModalOpen, setNewTicketModalOpen] = useState(false);
  const [showAllTickets, setShowAllTickets] = useState(false);
  const searchInputRef = useRef();
  const { user } = useContext(AuthContext);
  const [openCount, setOpenCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const userQueueIds = user.queues.map((q) => q.id);
  const [selectedQueueIds, setSelectedQueueIds] = useState(userQueueIds || []);

  useEffect(() => {
    if (user.profile.toUpperCase() === "ADMIN") {
      setShowAllTickets(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab === "search") {
      searchInputRef.current.focus();
      setSearchParam("");
    }
  }, [tab]);

  let searchTimeout;

  const handleSearch = (e) => {
    const searchedTerm = e.target.value.toLowerCase();

    clearTimeout(searchTimeout);

    if (searchedTerm === "") {
      setSearchParam(searchedTerm);
      setTab("open");
      return;
    }

    searchTimeout = setTimeout(() => {
      setSearchParam(searchedTerm);
    }, 500);
  };

  const handleChangeTab = (e, newValue) => {
    setTab(newValue);
  };

  const handleChangeTabOpen = (e, newValue) => {
    setTabOpen(newValue);
  };

  const applyPanelStyle = (status) => {
    if (tabOpen !== status) {
      return { display: "none" };
    }
  };

  return (
    <Paper square elevation={0} className={classes.ticketsWrapper} style={{ height: "100%" }}>
      <NewTicketModal
        modalOpen={newTicketModalOpen}
        onClose={(e) => setNewTicketModalOpen(false)}
      />
      <div className={classes.ticketOptionsBox}>
        <Typography component="h1" variant="h6" className={classes.title}>
          {i18n.t("tickets.tabs.open.title")}
        </Typography>
        {tab !== "search" && (
          <>
            <Button
              variant="contained"
              color="primary"
              className={classes.newTicket}
              aria-label={i18n.t("ticketsManager.buttons.newConversation")}
              onClick={() => setNewTicketModalOpen(true)}
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              {i18n.t("ticketsManager.buttons.newTicket")}
            </Button>
            <Can
              role={user.profile}
              perform="tickets-manager:showall"
              yes={() => (
                <FormControlLabel
                  label={i18n.t("tickets.buttons.showAll")}
                  labelPlacement="start"
                  control={
                    <Switch
                      size="small"
                      checked={showAllTickets}
                      onChange={() => setShowAllTickets((prevState) => !prevState)}
                      name="showAllTickets"
                      color="primary"
                    />
                  }
                />
              )}
            />
          </>
        )}
        <TicketsQueueSelect
          selectedQueueIds={selectedQueueIds}
          userQueues={user?.queues}
          onChange={(values) => setSelectedQueueIds(values)}
        />
      </div>
      <Tabs
        className={classes.tabBar}
        value={tab}
        onChange={handleChangeTab}
        variant="fullWidth"
        indicatorColor="primary"
        textColor="primary"
        aria-label={i18n.t("chat.ticketViews")}
      >
        <Tab
          value="open"
          id="simple-tab-open" aria-controls={tab === "open" ? "simple-tabpanel-open" : undefined}
          label={i18n.t("tickets.tabs.open.title")}
          classes={{ root: classes.tab }}
        />
        <Tab
          value="closed"
          id="simple-tab-closed" aria-controls={tab === "closed" ? "simple-tabpanel-closed" : undefined}
          label={i18n.t("tickets.tabs.closed.title")}
          classes={{ root: classes.tab }}
        />
        <Tab
          value="search"
          id="simple-tab-search" aria-controls={tab === "search" ? "simple-tabpanel-search" : undefined}
          label={<><Search size={16} strokeWidth={1.75} aria-hidden="true" />{i18n.t("tickets.tabs.search.title")}</>}
          classes={{ root: classes.tab }}
        />
      </Tabs>
      {tab === "search" && (
        <div className={classes.searchWrapper}>
          <Search size={16} strokeWidth={1.75} aria-hidden="true" className={classes.searchIcon} />
          <InputBase
            className={classes.searchInput}
            inputRef={searchInputRef}
            inputProps={{ "aria-label": i18n.t("tickets.search.placeholder") }}
            placeholder={i18n.t("tickets.search.placeholder")}
            type="search"
            onChange={handleSearch}
          />
        </div>
      )}
      <TabPanel value={tab} name="open" className={classes.ticketsWrapper}>
        <Tabs
          className={`${classes.tabBar} ${classes.subTabs}`}
          value={tabOpen}
          onChange={handleChangeTabOpen}
          indicatorColor="primary"
          textColor="primary"
          variant="fullWidth"
          aria-label={i18n.t("tickets.tabs.open.title")}
        >
          <Tab
            className={classes.tab}
            label={
              <>
                {i18n.t("ticketsList.assignedHeader")}
                {openCount > 0 && <span className={classes.count}>{openCount}</span>}
              </>
            }
            value={"open"}
          />
          <Tab
            className={classes.tab}
            label={
              <>
                {i18n.t("ticketsList.pendingHeader")}
                {pendingCount > 0 && <span className={classes.count}>{pendingCount}</span>}
              </>
            }
            value={"pending"}
          />
        </Tabs>
        <Paper square elevation={0} className={classes.ticketsWrapper}>
          <TicketsList
            status="open"
            showAll={showAllTickets}
            selectedQueueIds={selectedQueueIds}
            updateCount={(val) => setOpenCount(val)}
            style={applyPanelStyle("open")}
          />
          <TicketsList
            status="pending"
            selectedQueueIds={selectedQueueIds}
            updateCount={(val) => setPendingCount(val)}
            style={applyPanelStyle("pending")}
          />
        </Paper>
      </TabPanel>
      <TabPanel value={tab} name="closed" className={classes.ticketsWrapper}>
        <TicketsList
          status="closed"
          showAll={true}
          selectedQueueIds={selectedQueueIds}
        />
      </TabPanel>
      <TabPanel value={tab} name="search" className={classes.ticketsWrapper}>
        <TicketsList
          searchParam={searchParam}
          showAll={true}
          selectedQueueIds={selectedQueueIds}
        />
      </TabPanel>
    </Paper>
  );
};

export default TicketsManager;
