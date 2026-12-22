from enum import StrEnum, auto


class DatabaseSSLMode(StrEnum):
    DISABLE = "disable"
    REQUIRE = "require"
    VERIFY_CA = "verify-ca"
    VERIFY_FULL = "verify-full"


class Role(StrEnum):
    SUPERUSER = auto()
    ADMIN = auto()
    USER = auto()


class ServiceStatus(StrEnum):
    OK = auto()
    WARNING = auto()
    ERROR = auto()


class InvoiceStatus(StrEnum):
    PENDING = auto()
    PROCESSING = auto()
    PAID = auto()
    CANCELLED = auto()


class PaymentMethod(StrEnum):
    YOOKASSA_SBP = "yookassa:sbp"


class Currency(StrEnum):
    EUR = "EUR"
    RUB = "RUB"
    USD = "USD"
