import React from 'react';
import toastError from "../../errors/toastError";

import Typography from "@material-ui/core/Typography";

import { Button, Divider } from "@material-ui/core";
import { i18n } from "../../translate/i18n";

const LocationPreview = ({ image, link, description }) => {

    const handleLocation = async() => {
        try {
            window.open(link);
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
				<div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 4 }}>
					<div style={{ maxWidth: "100%" }}>
						<img src={image} alt="" style={{ display: "block", width: 100, maxWidth: "100%", aspectRatio: "16 / 9", objectFit: "contain" }} />
					</div>
					{ description && (
					<div style={{ flex: "1 1 120px", minWidth: 0 }}>
						<Typography component="div" variant="subtitle1" color="primary" gutterBottom>
							<div dangerouslySetInnerHTML={{ __html: description.replace('\\n', '<br />') }}></div>
						</Typography>
					</div>
					)}
					<div style={{ flexBasis: "100%" }}>
						<Divider />
						<Button
							fullWidth
							color="primary"
							onClick={handleLocation}
							disabled={!link}
						>{i18n.t("messagesList.media.openLocation")}</Button>
					</div>
				</div>
			</div>
		</>
	);

};

export default LocationPreview;