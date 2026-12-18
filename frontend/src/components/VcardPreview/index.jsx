import React, { useEffect, useState, useContext } from 'react';
import { useHistory } from "react-router-dom";
import toastError from "../../errors/toastError";
import api from "../../services/api";

import Avatar from "@material-ui/core/Avatar";
import Typography from "@material-ui/core/Typography";
import Grid from "@material-ui/core/Grid";

import { AuthContext } from "../../context/Auth/AuthContext";

import { Button, Divider } from "@material-ui/core";
import { useTheme } from "@material-ui/core/styles";
import { i18n } from "../../translate/i18n";

const VcardPreview = ({ contact, numbers }) => {
    const history = useHistory();
    const theme = useTheme();
    const { user } = useContext(AuthContext);

    const [selectedContact, setContact] = useState({
        name: "",
        number: 0,
        profilePicUrl: ""
    });

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            const fetchContacts = async () => {
                try {
                    let contactObj = {
                        name: contact,
                        // number: numbers.replace(/\D/g, ""),
                        number: numbers !== undefined && numbers.replace(/\D/g, ""),
                        email: ""
                    }
                    const { data } = await api.post("/contact", contactObj);
                    setContact(data)

                } catch (err) {
                    console.log(err)
                    toastError(err);
                }
            };
            fetchContacts();
        }, 500);
        return () => clearTimeout(delayDebounceFn);
    }, [contact, numbers]);

    const handleNewChat = async () => {
        try {
            const { data: ticket } = await api.post("/tickets", {
                contactId: selectedContact.id,
                userId: user.id,
                status: "open",
            });
            history.push(`/tickets/${ticket.id}`);
        } catch (err) {
            toastError(err);
        }
    }

    return (
        <>
            <div style={{
                width: 250,
                maxWidth: "100%",
            }}>
                <Grid container alignItems="center" style={{ gap: 4 }}>
                    <Grid item>
                        <Avatar src={selectedContact.profilePicUrl} style={{ width: 32, height: 32, backgroundColor: theme.workspace.avatar, color: theme.palette.text.secondary }} />
                    </Grid>
                    <Grid item xs zeroMinWidth>
                        <Typography variant="subtitle1" color="primary">
                            {selectedContact.name}
                        </Typography>
                    </Grid>
                    <Grid item xs={12}>
                        <Divider />
                        <Button
                            fullWidth
                            color="primary"
                            onClick={handleNewChat}
                            disabled={!selectedContact.number}
                        >{i18n.t("messagesList.media.startChat")}</Button>
                    </Grid>
                </Grid>
            </div>
        </>
    );

};

export default VcardPreview;