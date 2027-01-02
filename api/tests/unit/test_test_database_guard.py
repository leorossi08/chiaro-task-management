import pytest
from tests.conftest import check_test_database


@pytest.mark.parametrize(
    "url",
    [
        "postgresql+psycopg://chiaro_app:pw@localhost:5432/chiaro",
        "postgresql+psycopg://chiaro:pw@localhost:5432/chiaro_test_backup",
        "postgresql+psycopg://chiaro:pw@localhost:5432/",
    ],
)
def test_refuses_a_database_not_named_as_a_test_one(url: str) -> None:
    with pytest.raises(pytest.UsageError, match="_test"):
        check_test_database(url)


def test_accepts_the_ci_database() -> None:
    url = "postgresql+psycopg://chiaro:chiaro_test_password@localhost:5432/chiaro_test"
    assert check_test_database(url) == url
