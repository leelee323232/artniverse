import Link from "next/link";
import { Button } from "@/components/ui/button";
import { WithdrawalRecords } from "@/components/withdrawals/records";
import { WithdrawalShell } from "@/components/withdrawals/shared";

export default function WithdrawalRecordsPage() {
  return <WithdrawalShell title="提領進度紀錄" description="查看申請進度，並在第一階段通過後下載憑單與上傳資料。">
    <div className="flex justify-end"><Button asChild><Link href="/creator-portal/wallet/withdraw/">申請提領</Link></Button></div>
    <WithdrawalRecords />
  </WithdrawalShell>;
}
