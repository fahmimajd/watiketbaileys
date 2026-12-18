import faker from "faker";
import AppError from "../../../errors/AppError";
import DeleteUserService from "../../../services/UserServices/DeleteUserService";
import { disconnect, useUserFixtures } from "../../utils/database";

describe("User", () => {
  const createUser = useUserFixtures();

  afterAll(async () => {
    await disconnect();
  });

  it("should be delete a existing user", async () => {
    const { id } = await createUser({
      name: faker.name.findName(),
      email: faker.internet.email(),
      password: faker.internet.password()
    });

    await expect(DeleteUserService(id)).resolves.not.toThrow();
  });

  it("to throw an error if tries to delete a non existing user", async () => {
    await expect(DeleteUserService(0)).rejects.toBeInstanceOf(
      AppError
    );
  });
});
