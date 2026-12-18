import React, { useState, useContext } from "react";
import { Link as RouterLink } from "react-router-dom";

import { Link, TextField } from "@material-ui/core";
import AuthFormLayout, { AuthSubmit, authFieldProps, PasswordAdornment } from "../../components/AuthFormLayout";

import { i18n } from "../../translate/i18n";

import { AuthContext } from "../../context/Auth/AuthContext";

const Login = () => {
  const [user, setUser] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);

  const { handleLogin, loading } = useContext(AuthContext);

  const handleChangeInput = (e) => {
    setUser({ ...user, [e.target.name]: e.target.value });
  };

  const handlSubmit = (e) => {
    e.preventDefault();
    handleLogin(user);
  };

  return (
    <AuthFormLayout action="login" busy={loading}>
      <form noValidate onSubmit={handlSubmit}>
        <TextField
          {...authFieldProps}
          required
          id="email"
          label={i18n.t("login.form.email")}
          name="email"
          value={user.email}
          onChange={handleChangeInput}
          autoComplete="email"
          inputProps={{ inputMode: "email" }}
          autoFocus
        />
        <TextField
          {...authFieldProps}
          required
          name="password"
          label={i18n.t("login.form.password")}
          id="password"
          value={user.password}
          onChange={handleChangeInput}
          autoComplete="current-password"
          type={showPassword ? "text" : "password"}
          InputProps={{ endAdornment: <PasswordAdornment visible={showPassword} onToggle={() => setShowPassword(visible => !visible)} /> }}
        />
        <AuthSubmit action="login" />
        <Link component={RouterLink} to="/signup">{i18n.t("login.buttons.register")}</Link>
      </form>
    </AuthFormLayout>
  );
};

export default Login;
