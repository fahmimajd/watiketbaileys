import { Table, Column, Model, PrimaryKey, DataType } from "sequelize-typescript";

@Table({ tableName: "FailedMediaRecoveries", timestamps: false })
class FailedMediaRecovery extends Model<FailedMediaRecovery,
  Pick<FailedMediaRecovery, "messageId" | "payload" | "expiresAt">> {
  @PrimaryKey
  @Column
  messageId: string;

  @Column(DataType.TEXT)
  payload: string;

  @Column(DataType.DATE)
  expiresAt: Date;
}

export default FailedMediaRecovery;
