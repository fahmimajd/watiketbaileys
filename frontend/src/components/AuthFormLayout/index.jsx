import React from "react";
import { Button, IconButton, InputAdornment, Typography } from "@material-ui/core";
import { makeStyles } from "@material-ui/core/styles";
import { Eye, EyeOff } from "lucide-react";
import { i18n } from "../../translate/i18n";

const useStyles = makeStyles(theme => ({
  page: {
    minHeight: "100vh",
    "@supports (height: 100dvh)": { minHeight: "100dvh" },
    [`@media ${theme.workspace.compact}`]: { minHeight: 0, overflowY: "auto" },
    display: "flex",
    padding: "clamp(16px, 4vh, 40px) 16px",
    "@media (max-height: 440px)": { paddingBlock: 12 },
  },
  column: {
    width: "100%",
    maxWidth: 360,
    minWidth: 0,
    margin: "auto",
    "& form": { display: "grid", gap: 16 },
    "& label": { color: theme.palette.text.secondary, fontWeight: 500 },
    "& label.Mui-focused, & .MuiFormControl-root:focus-within label": { color: theme.palette.primary.main },
    "& label.Mui-error, & .MuiFormHelperText-root.Mui-error": { color: theme.workspace.error },
    "& .MuiOutlinedInput-root": { minHeight: 48, background: theme.palette.background.paper },
    "& .MuiOutlinedInput-root:focus-within .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.primary.main, borderWidth: 2 },
    "& .MuiOutlinedInput-root.Mui-error .MuiOutlinedInput-notchedOutline": { borderColor: theme.workspace.error },
    "& .MuiOutlinedInput-input": { padding: "13px 14px", fontSize: "1rem" },
    "& form a": {
      justifySelf: "start",
      display: "inline-flex",
      alignItems: "center",
      minHeight: 44,
      maxWidth: "100%",
      color: theme.palette.text.primary,
      textDecoration: "underline",
      textUnderlineOffset: 3,
    },
    "@media (max-height: 440px)": {
      "& header": { paddingBottom: 8, marginBottom: 8 },
      "& h2": { marginBottom: 8 },
      "& form": { gap: 8 },
    },
  },
  brand: {
    display: "grid",
    gridTemplateColumns: "36px minmax(0, 1fr)",
    alignItems: "center",
    gap: 12,
    borderBottom: `1px solid ${theme.palette.divider}`,
    paddingBottom: 20,
    marginBottom: 20,
    "& h1": { fontSize: "1.25rem", lineHeight: 1.25 },
    "& p": { marginTop: 4 },
  },
  mark: {
    display: "grid",
    placeItems: "center",
    width: 36,
    height: 36,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: theme.palette.type === "dark" ? theme.palette.text.primary : theme.workspace.outgoing,
  },
  heading: { marginBottom: 16 },
  status: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
}));

export const authFieldProps = { fullWidth: true, variant: "outlined", InputLabelProps: { shrink: true } };

export const PasswordAdornment = ({ visible, onToggle }) => {
  const Icon = visible ? EyeOff : Eye;
  return (
    <InputAdornment position="end">
      <IconButton type="button" aria-label={i18n.t("auth.showPassword")} aria-pressed={visible}
        aria-controls="password" onClick={onToggle} style={{ width: 44, height: 44 }}>
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      </IconButton>
    </InputAdornment>
  );
};

export const AuthSubmit = ({ action, busy }) => (
  <Button type="submit" fullWidth variant="contained" color="primary" style={{ minHeight: 44 }}>
    {i18n.t(`${action}.buttons.${busy ? "submitting" : "submit"}`)}
  </Button>
);

const AuthFormLayout = ({ action, busy, children }) => {
  const classes = useStyles();
  return (
    <main data-lawet-auth className={classes.page}>
      <section className={classes.column} aria-labelledby="auth-heading">
        <header className={classes.brand}>
          <span className={classes.mark}><img src="/sapuan.svg" width="24" height="24" alt="" /></span>
          <div>
            <Typography component="h1" variant="h5">Lawet Kebumen</Typography>
            <Typography color="textSecondary" lang="id">Ruang komunikasi pelayanan masyarakat</Typography>
          </div>
        </header>
        <Typography id="auth-heading" component="h2" variant="h6" className={classes.heading}>
          {i18n.t(`${action}.title`)}
        </Typography>
        <div role="status" className={classes.status}>
          {busy ? i18n.t(`${action}.buttons.submitting`) : ""}
        </div>
        {children}
      </section>
    </main>
  );
};

export default AuthFormLayout;
