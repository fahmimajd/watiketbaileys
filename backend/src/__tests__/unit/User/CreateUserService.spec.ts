import faker from "faker";
import AppError from "../../../errors/AppError";
import { disconnect, useUserFixtures } from "../../utils/database";

describe("User", () => {
  const createUser = useUserFixtures();

  afterAll(async () => {
    await disconnect();
  });

  it("should be able to create a new user", async () => {
    const user = await createUser({
      name: faker.name.findName(),
      email: faker.internet.email(),
      password: faker.internet.password()
    });

    expect(user).toHaveProperty("id");
  });

  it("should not be able to create a user with duplicated email", async () => {
    const email = faker.internet.email();
    await createUser({
      name: faker.name.findName(),
      email,
      password: faker.internet.password()
    });

    try {
      await createUser({
        name: faker.name.findName(),
        email,
        password: faker.internet.password()
      });
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(400);
    }
  });
});
