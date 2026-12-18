import { toast } from "react-toastify";
import { i18n } from "../translate/i18n";

const toastError = (err, className) => {
	const errorMsg = err.response?.data?.message || err.response?.data?.error;
	if (errorMsg) {
		if (i18n.exists(`backendErrors.${errorMsg}`)) {
			toast.error(i18n.t(`backendErrors.${errorMsg}`), {
				toastId: errorMsg,
				className,
			});
		} else {
			toast.error(errorMsg, {
				toastId: errorMsg,
				className,
			});
		}
	} else {
		toast.error(i18n.t("errors.generic"), { className });
	}
};

export default toastError;
