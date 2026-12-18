import { makeStyles } from "@material-ui/core/styles";

export const useManagementDialogStyles = makeStyles(theme => ({
  paper: {
    margin: 12,
    boxShadow: theme.shadows[3],
    "&.MuiDialog-paperFullWidth": { width: "calc(100% - 24px)" },
    "&.MuiDialog-paperScrollPaper": { maxHeight: "calc(100% - 24px)" },
    "& .MuiDialogTitle-root": { padding: theme.spacing(3, 4) },
    "& .MuiDialogTitle-root h2": { fontSize: "1.125rem", fontWeight: 600 },
    "& .MuiDialogContent-root": { padding: theme.spacing(3, 4), minHeight: 0 },
    "& .MuiDialogActions-root": { padding: theme.spacing(2, 4), flexWrap: "wrap", rowGap: theme.spacing(2) },
    "& .MuiOutlinedInput-root.Mui-error .MuiOutlinedInput-notchedOutline": { borderColor: theme.workspace.error },
    "& .MuiFormHelperText-root.Mui-error": { color: theme.workspace.error },
    "& .MuiButton-outlined:not(.Mui-disabled)": { borderColor: theme.workspace.controlBorder, color: theme.palette.text.primary },
    [`@media ${theme.workspace.compact}`]: { "& .MuiButton-root": { minHeight: 44 } },
  },
  form: { minHeight: 0, display: "flex", flexDirection: "column" },
}));
