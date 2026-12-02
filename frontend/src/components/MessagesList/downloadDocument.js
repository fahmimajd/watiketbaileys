import api from "../../services/api";

const downloadDocument = async ({ mediaUrl, body }) => {
  const { data } = await api.get(mediaUrl, { responseType: "blob" });
  const storedName = mediaUrl.split("/").pop().split("?")[0];
  const extension = /\.vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet$/i.test(storedName)
    ? "xlsx"
    : storedName.match(/\.([a-z0-9]{1,10})$/i)?.[1] || "bin";
  const filename = typeof body === "string" && !/[\\/\r\n]/.test(body) &&
    body.toLowerCase().endsWith(`.${extension.toLowerCase()}`)
    ? body : `document.${extension}`;
  const url = window.URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => window.URL.revokeObjectURL(url), 60000);
};

export default downloadDocument;
