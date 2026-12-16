import { Icon } from "@iconify/react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

interface ListErrorProps {
  onRetry: () => void;
}

export function ListError({ onRetry }: ListErrorProps) {
  const { t } = useTranslation();

  return (
    <Empty className="border-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon="lucide:triangle-alert" />
        </EmptyMedia>
        <EmptyTitle>{t("common:somethingWentWrong")}</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("common:tryAgain")}
        </Button>
      </EmptyContent>
    </Empty>
  );
}
