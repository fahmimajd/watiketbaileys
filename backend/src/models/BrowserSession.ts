import { Table, Column, Model, DataType, PrimaryKey, ForeignKey, BelongsTo } from "sequelize-typescript";
import User from "./User";

@Table({ timestamps: false })
class BrowserSession extends Model<BrowserSession, Pick<BrowserSession, "id" | "userId" | "nonce" | "expiresAt">> {
  @PrimaryKey
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => User)
  @Column(DataType.INTEGER)
  userId: number;

  @BelongsTo(() => User)
  user: User;

  @Column(DataType.UUID)
  nonce: string;

  @Column(DataType.DATE)
  expiresAt: Date;
}

export default BrowserSession;
