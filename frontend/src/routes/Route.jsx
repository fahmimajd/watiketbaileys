import React, { useContext } from "react";
import { Route as RouterRoute, Redirect } from "react-router-dom";

import { AuthContext } from "../context/Auth/AuthContext";
import BackdropLoading from "../components/BackdropLoading";

const Route = ({ component: Component, isPrivate = false, loadingMessage, ...rest }) => {
  const { isAuth, loading } = useContext(AuthContext);

  return (
    <RouterRoute {...rest} render={routeProps => {
      if (isAuth === isPrivate) {
        return (
          <>
            {loading && <BackdropLoading message={loadingMessage} />}
            <Component {...routeProps} />
          </>
        );
      }
      if (loading) return <BackdropLoading />;
      return <Redirect to={{ pathname: isPrivate ? "/login" : "/", state: { from: routeProps.location } }} />;
    }} />
  );
};

export default Route;
