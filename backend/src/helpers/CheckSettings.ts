import Setting from "../models/Setting";

const CheckSettings = async (key: string): Promise<string | undefined> => {
  const setting = await Setting.findOne({
    where: { key }
  });

  return setting?.value;
};

export default CheckSettings;
