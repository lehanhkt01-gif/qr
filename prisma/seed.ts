import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log("Bảng User đã có dữ liệu, bỏ qua bước tạo Admin mặc định.");
    return;
  }

  const username = process.env.ADMIN_USERNAME?.trim() || "admin";
  const password = process.env.ADMIN_PASSWORD?.trim();

  if (!password || password.length < 8) {
    throw new Error(
      "ADMIN_PASSWORD phải được cấu hình trong .env và có ít nhất 8 ký tự."
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.user.create({
    data: {
      username,
      passwordHash,
      fullName: "Quản trị viên Ea Súp Số",
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  // Tạo thư mục mẫu ban đầu
  await prisma.qrFolder.createMany({
    data: [
      { name: "Lịch họp & Văn bản", color: "#0F766E", userId: admin.id },
      { name: "Nông sản & OCOP", color: "#059669", userId: admin.id },
      { name: "Tuyên truyền & Dịch vụ công", color: "#0284C7", userId: admin.id },
    ],
  });

  // Tạo logo mặc định trong thư viện
  await prisma.systemLogo.createMany({
    data: [
      {
        name: "Ea Súp Số (Chính thức)",
        filePath: "/logos/easup-so.svg",
        createdById: admin.id,
      },
      {
        name: "Hành chính công",
        filePath: "/logos/hanh-chinh.svg",
        createdById: admin.id,
      },
      {
        name: "Nông sản Ea Súp",
        filePath: "/logos/nong-san.svg",
        createdById: admin.id,
      },
    ],
  });

  console.log(`Đã khởi tạo tài khoản Admin "${admin.username}" và dữ liệu mẫu thành công.`);
}

main()
  .catch((e) => {
    console.error("Lỗi khi chạy seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

