import { redirect } from "next/navigation";

// 첫 화면은 학생 목록. 로그인하지 않았으면 proxy가 /login으로 보낸다.
export default function Home() {
  redirect("/students");
}
