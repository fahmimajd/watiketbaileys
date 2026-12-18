import React, { useState, useEffect } from "react";
import { makeStyles } from "@material-ui/core/styles";
import Paper from "@material-ui/core/Paper";
import Typography from "@material-ui/core/Typography";
import TextField from "@material-ui/core/TextField";
import { toast } from "react-toastify";
import { subscribe } from "../../services/socket-io";
import api from "../../services/api";
import { i18n } from "../../translate/i18n";
import toastError from "../../errors/toastError";

const useStyles = makeStyles(theme => ({
  root: theme.workspace.managementPadding,
  title: { marginBottom: theme.spacing(3), lineHeight: 1.3 },
  section: {
    padding: theme.spacing(4),
    maxWidth: 704,
    margin: `0 auto ${theme.spacing(3)}px`,
    "& h2": { fontWeight: 600, marginBottom: theme.spacing(2) },
    "& .MuiFormHelperText-root": { overflowWrap: "anywhere" },
  },
  hours: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: theme.spacing(0, 3),
    [`@media ${theme.workspace.compact}`]: { gridTemplateColumns: "minmax(0, 1fr)" },
  },
  error: { color: theme.workspace.error },
}));

const Settings = () => {
  const classes = useStyles();
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await api.get("/settings");
        setSettings(data);
      } catch (err) {
        setLoadError(err.response?.status === 403 ? "settings.denied" : "settings.loadError");
        toastError(err);
      }
    };
    fetchSettings();
  }, []);

  useEffect(() => subscribe({
    settings(data) {
      if (data.action === "update") {
        setSettings(previous => {
          const index = previous?.findIndex(setting => setting.key === data.setting.key);
          if (index == null || index < 0) return previous;
          const next = previous.slice();
          next[index] = { ...next[index], value: data.setting.value };
          return next;
        });
      }
    },
  }), []);

  const handleChangeSetting = async e => {
    const { name, value } = e.target;
    try {
      await api.put(`/settings/${name}`, { value });
      toast.success(i18n.t("settings.success"));
    } catch (err) {
      toastError(err);
    }
  };

  const field = (id, name, label, props) => (
    <TextField
      id={id}
      name={name}
      label={i18n.t(label)}
      value={settings.find(setting => setting.key === name)?.value ?? ""}
      onChange={handleChangeSetting}
      margin="dense"
      variant="outlined"
      fullWidth
      {...props}
    />
  );
  const toggle = (id, name, label) => field(id, name, label, {
    select: true,
    SelectProps: { native: true },
    children: ["enabled", "disabled"].map(value => (
      <option key={value} value={value}>{i18n.t(`settings.settings.userCreation.options.${value}`)}</option>
    )),
  });
  const section = (name, children) => (
    <Paper component="section" variant="outlined" aria-labelledby={`settings-${name}`} className={classes.section}>
      <Typography component="h2" id={`settings-${name}`}>{i18n.t(`settings.sections.${name}`)}</Typography>
      {children}
    </Paper>
  );

  return (
    <div className={classes.root}>
      <Typography component="h1" variant="h6" className={classes.title}>{i18n.t("settings.title")}</Typography>
      {settings ? <>
        {section("account", toggle("userCreation-setting", "userCreation", "settings.settings.userCreation.name"))}
        {section("integration", field("api-token-setting", "userApiToken", "settings.fields.token", {
          InputProps: { readOnly: true }, onChange: undefined,
        }))}
        {section("reply", <>
          {toggle("outofhours-setting", "outOfHours", "settings.fields.autoReply")}
          {field("outofhours-message", "outOfHoursMessage", "settings.fields.replyMessage", { multiline: true, rows: 3 })}
        </>)}
        {section("hours", <>
          <div className={classes.hours}>
            {field("business-start", "businessHoursStart", "settings.fields.start")}
            {field("business-end", "businessHoursEnd", "settings.fields.end")}
          </div>
          {field("business-days", "businessDays", "settings.fields.days", { helperText: i18n.t("settings.fields.daysHelp") })}
          {field("business-tz", "businessTzOffsetMin", "settings.fields.offset", { helperText: i18n.t("settings.fields.offsetHelp") })}
        </>)}
      </> : loadError ? (
        <Typography role="alert" className={classes.error}>{i18n.t(loadError)}</Typography>
      ) : (
        <Typography role="status" color="textSecondary">{i18n.t("settings.loading")}</Typography>
      )}
    </div>
  );
};

export default Settings;
