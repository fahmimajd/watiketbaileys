import React, { useEffect, useRef, useState } from "react";

import * as Yup from "yup";
import { useHistory } from "react-router-dom";
import { Link as RouterLink } from "react-router-dom";
import { toast } from "react-toastify";
import { Formik, Form, Field } from "formik";

import { Link, TextField } from "@material-ui/core";
import AuthFormLayout, { AuthSubmit, authFieldProps, PasswordAdornment } from "../../components/AuthFormLayout";

import { i18n } from "../../translate/i18n";

import api from "../../services/api";
import toastError from "../../errors/toastError";

const UserSchema = Yup.object().shape({
	name: Yup.string()
		.min(2, () => i18n.t("validation.tooShort"))
		.max(50, () => i18n.t("validation.tooLong"))
		.required(() => i18n.t("validation.required")),
	password: Yup.string().min(5, () => i18n.t("validation.tooShort")).max(50, () => i18n.t("validation.tooLong")),
	email: Yup.string().email(() => i18n.t("validation.email")).required(() => i18n.t("validation.required")),
});

const SignUp = () => {
	const history = useHistory();

	const initialState = { name: "", email: "", password: "" };
	const [showPassword, setShowPassword] = useState(false);
	const [user] = useState(initialState);
	const [pendingRequests, setPendingRequests] = useState(0);
	const mounted = useRef(false);
	useEffect(() => {
		mounted.current = true;
		return () => { mounted.current = false; };
	}, []);

	const handleSignUp = async values => {
		if (mounted.current) setPendingRequests(count => count + 1);
		try {
			await api.post("/auth/signup", values);
			toast.success(i18n.t("signup.toasts.success"));
			history.push("/login");
		} catch (err) {
			toastError(err);
		} finally {
			if (mounted.current) setPendingRequests(count => count - 1);
		}
	};

	return (
		<AuthFormLayout action="signup" busy={pendingRequests > 0}>
				<Formik
					initialValues={user}
					enableReinitialize={true}
					validationSchema={UserSchema}
					onSubmit={(values, actions) => {
						setTimeout(() => {
							handleSignUp(values);
							actions.setSubmitting(false);
						}, 400);
					}}
				>
					{({ touched, errors, isSubmitting }) => (
						<Form>
							<Field
								{...authFieldProps}
								as={TextField}
								autoComplete="name"
								name="name"
								error={touched.name && Boolean(errors.name)}
								helperText={touched.name && errors.name}
								id="name"
								label={i18n.t("signup.form.name")}
								autoFocus
							/>
							<Field
								{...authFieldProps}
								as={TextField}
								id="email"
								label={i18n.t("signup.form.email")}
								name="email"
								error={touched.email && Boolean(errors.email)}
								helperText={touched.email && errors.email}
								autoComplete="email"
								inputProps={{ inputMode: "email" }}
							/>
							<Field
								{...authFieldProps}
								as={TextField}
								name="password"
								id="password"
								autoComplete="new-password"
								error={touched.password && Boolean(errors.password)}
								helperText={touched.password && errors.password}
								label={i18n.t("signup.form.password")}
								type={showPassword ? "text" : "password"}
								InputProps={{ endAdornment: <PasswordAdornment visible={showPassword} onToggle={() => setShowPassword(visible => !visible)} /> }}
							/>
							<AuthSubmit action="signup" busy={isSubmitting || pendingRequests > 0} />
							<Link component={RouterLink} to="/login">{i18n.t("signup.buttons.login")}</Link>
						</Form>
					)}
				</Formik>
		</AuthFormLayout>
	);
};

export default SignUp;
