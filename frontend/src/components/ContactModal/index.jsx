import React, { useState, useEffect, useRef } from "react";

import * as Yup from "yup";
import { Formik, FieldArray, Form, Field } from "formik";
import { toast } from "react-toastify";

import { makeStyles } from "@material-ui/core/styles";
import { green } from "@material-ui/core/colors";
import Button from "@material-ui/core/Button";
import TextField from "@material-ui/core/TextField";
import Dialog from "@material-ui/core/Dialog";
import DialogActions from "@material-ui/core/DialogActions";
import DialogContent from "@material-ui/core/DialogContent";
import DialogTitle from "@material-ui/core/DialogTitle";
import Typography from "@material-ui/core/Typography";
import IconButton from "@material-ui/core/IconButton";
import CircularProgress from "@material-ui/core/CircularProgress";
import { Trash2 } from "lucide-react";

import { i18n } from "../../translate/i18n";

import api from "../../services/api";
import toastError from "../../errors/toastError";
import { useManagementDialogStyles } from "../ManagementList/dialogStyles";

const useStyles = makeStyles(theme => ({
	root: {
		display: "flex",
		flexWrap: "wrap",
	},
	textField: {
		marginRight: theme.spacing(1),
		flex: 1,
	},

	extraAttr: {
		display: "flex",
		justifyContent: "center",
		alignItems: "center",
	},

	btnWrapper: {
		position: "relative",
	},

	buttonProgress: {
		color: green[500],
		position: "absolute",
		top: "50%",
		left: "50%",
		marginTop: -12,
		marginLeft: -12,
	},
	inspectorPaper: {
		width: 440,
		margin: 12,
		boxShadow: theme.shadows[3],
		"&.MuiDialog-paperScrollPaper": { maxWidth: "calc(100% - 24px)", maxHeight: "calc(100% - 24px)" },
		"& .MuiDialogTitle-root": { padding: theme.spacing(3, 4) },
		"& .MuiDialogTitle-root h2": { fontSize: "1rem", fontWeight: 600 },
		"& .MuiDialogContent-root": { padding: theme.spacing(3, 4), "& .MuiFormControl-root": { marginRight: 0 } },
		"& .MuiDialogContent-root h3": { fontWeight: 600, fontSize: "0.875rem" },
		"& .MuiDialogActions-root": { padding: theme.spacing(2, 4), flexWrap: "wrap", rowGap: theme.spacing(2) },
		"& .MuiOutlinedInput-root.Mui-error .MuiOutlinedInput-notchedOutline": { borderColor: theme.workspace.error },
		"& .MuiFormHelperText-root.Mui-error": { color: theme.workspace.error },
		"& button.MuiButton-outlined:not(.Mui-disabled)": { borderColor: theme.workspace.controlBorder, color: theme.palette.text.primary },
		[`@media ${theme.workspace.compact}`]: { "& .MuiButton-root": { minHeight: 44 } },
	},
	inspectorForm: { minHeight: 0, display: "flex", flexDirection: "column" },
	inspectorAttribute: {
		display: "grid",
		alignItems: "center",
		gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) auto",
		gap: theme.spacing(2),
		"& button": { width: 36, height: 36, color: theme.palette.text.secondary },
		[`@media ${theme.workspace.compact}`]: { "& button": { width: 44, height: 44 } },
		"@media (max-width: 359px)": { gridTemplateColumns: "minmax(0, 1fr) auto", "& .MuiFormControl-root:first-child": { gridColumn: "1 / -1" } },
	},
}));

const ContactSchema = Yup.object().shape({
	name: Yup.string()
		.min(2, () => i18n.t("validation.tooShort"))
		.max(50, () => i18n.t("validation.tooLong"))
		.required(() => i18n.t("validation.required")),
	number: Yup.string().min(8, () => i18n.t("validation.tooShort")).max(50, () => i18n.t("validation.tooLong")),
	email: Yup.string().email(() => i18n.t("validation.email")),
});

const ContactModal = ({ open, onClose, onExited, contactId, initialValues, onSave, inspectorEdit, management }) => {
	const classes = useStyles();
	const dialog = useManagementDialogStyles();
	const stacked = inspectorEdit || management;
	const isMounted = useRef(true);

	const initialState = {
		name: "",
		number: "",
		email: "",
	};

	const [contact, setContact] = useState(initialState);

	useEffect(() => {
		return () => {
			isMounted.current = false;
		};
	}, []);

	useEffect(() => {
		let current = true;
		const fetchContact = async () => {
			if (initialValues) {
				setContact(prevState => {
					return { ...prevState, ...initialValues };
				});
			}

			if (!contactId) return;

			try {
				const { data } = await api.get(`/contacts/${contactId}`);
				if (isMounted.current && (!inspectorEdit || current)) {
					setContact(data);
				}
			} catch (err) {
				if (!inspectorEdit || (isMounted.current && current)) toastError(err);
			}
		};

		fetchContact();
		return () => { current = false; };
	}, [contactId, open, initialValues, inspectorEdit]);

	const handleClose = () => {
		onClose();
		setContact(initialState);
	};

	const handleSaveContact = async values => {
		try {
			if (contactId) {
				await api.put(`/contacts/${contactId}`, values);
				handleClose();
			} else {
				const { data } = await api.post("/contacts", values);
				if (onSave) {
					onSave(data);
				}
				handleClose();
			}
			toast.success(i18n.t("contactModal.success"));
		} catch (err) {
			toastError(err);
		}
	};

	return (
		<div className={classes.root}>
			<Dialog open={open} onClose={handleClose} onExited={onExited} maxWidth={inspectorEdit ? false : management ? "sm" : "lg"} fullWidth={management} scroll="paper"
				aria-labelledby={stacked ? "form-dialog-title" : undefined}
				classes={stacked ? { paper: inspectorEdit ? classes.inspectorPaper : dialog.paper } : undefined}
			>
				<DialogTitle id="form-dialog-title">
					{contactId
						? `${i18n.t("contactModal.title.edit")}`
						: `${i18n.t("contactModal.title.add")}`}
				</DialogTitle>
				<Formik
					initialValues={contact}
					enableReinitialize={true}
					validationSchema={ContactSchema}
					onSubmit={(values, actions) => {
						setTimeout(() => {
							handleSaveContact(values);
							actions.setSubmitting(false);
						}, 400);
					}}
				>
					{({ values, errors, touched, isSubmitting }) => (
						<Form className={inspectorEdit ? classes.inspectorForm : management ? dialog.form : undefined}>
							<DialogContent dividers>
								<Typography component={stacked ? "h3" : undefined} variant="subtitle1" gutterBottom>
									{i18n.t("contactModal.form.mainInfo")}
								</Typography>
								<Field
									as={TextField}
									label={i18n.t("contactModal.form.name")}
									id={inspectorEdit ? "inspector-contact-name" : management ? "management-contact-name" : undefined}
									fullWidth={stacked}
									name="name"
									autoFocus
									error={touched.name && Boolean(errors.name)}
									helperText={touched.name && errors.name}
									variant="outlined"
									margin="dense"
									className={management ? undefined : classes.textField}
								/>
								<Field
									as={TextField}
									label={i18n.t("contactModal.form.number")}
									id={inspectorEdit ? "inspector-contact-number" : management ? "management-contact-number" : undefined}
									fullWidth={stacked}
									name="number"
									error={touched.number && Boolean(errors.number)}
									helperText={touched.number && errors.number}
									placeholder="5513912344321"
									variant="outlined"
									margin="dense"
								/>
								<div>
									<Field
										as={TextField}
										label={i18n.t("contactModal.form.email")}
										id={inspectorEdit ? "inspector-contact-email" : management ? "management-contact-email" : undefined}
										name="email"
										error={touched.email && Boolean(errors.email)}
										helperText={touched.email && errors.email}
										placeholder={i18n.t("contactModal.form.emailPlaceholder")}
										fullWidth
										margin="dense"
										variant="outlined"
									/>
								</div>
								<Typography
									style={{ marginBottom: 8, marginTop: 12 }}
									component={stacked ? "h3" : undefined}
									variant="subtitle1"
								>
									{i18n.t("contactModal.form.extraInfo")}
								</Typography>

								<FieldArray name="extraInfo">
									{({ push, remove }) => (
										<>
											{values.extraInfo &&
												values.extraInfo.length > 0 &&
												values.extraInfo.map((info, index) => (
													<div
														className={stacked ? classes.inspectorAttribute : classes.extraAttr}
														key={`${index}-info`}
													>
														<Field
															as={TextField}
															label={i18n.t("contactModal.form.extraName")}
															id={stacked ? `${inspectorEdit ? "inspector" : "management"}-attribute-${index}-name` : undefined}
															name={`extraInfo[${index}].name`}
															variant="outlined"
															margin="dense"
															className={management ? undefined : classes.textField}
														/>
														<Field
															as={TextField}
															label={i18n.t("contactModal.form.extraValue")}
															id={stacked ? `${inspectorEdit ? "inspector" : "management"}-attribute-${index}-value` : undefined}
															name={`extraInfo[${index}].value`}
															variant="outlined"
															margin="dense"
															className={management ? undefined : classes.textField}
														/>
														<IconButton
															size="small"
															aria-label={i18n.t("contactDrawer.removeAttribute", { index: index + 1 })}
															onClick={() => remove(index)}
														>
															<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
														</IconButton>
													</div>
												))}
											<div className={classes.extraAttr}>
												<Button
													style={{ flex: 1, marginTop: 8 }}
													variant="outlined"
													color="primary"
													onClick={() => push({ name: "", value: "" })}
												>
													{`+ ${i18n.t("contactModal.buttons.addExtraInfo")}`}
												</Button>
											</div>
										</>
									)}
								</FieldArray>
							</DialogContent>
							<DialogActions>
								<Button
									onClick={handleClose}
									color="secondary"
									disabled={isSubmitting}
									variant="outlined"
								>
									{i18n.t("contactModal.buttons.cancel")}
								</Button>
								<Button
									type="submit"
									color="primary"
									disabled={isSubmitting}
									variant="contained"
									className={classes.btnWrapper}
								>
									{contactId
										? `${i18n.t("contactModal.buttons.okEdit")}`
										: `${i18n.t("contactModal.buttons.okAdd")}`}
									{isSubmitting && (
										<CircularProgress
											size={24}
											className={classes.buttonProgress}
										/>
									)}
								</Button>
							</DialogActions>
						</Form>
					)}
				</Formik>
			</Dialog>
		</div>
	);
};

export default ContactModal;
