Feature: Fabric confirmation is logged with who and when
  Production Manager and Admin can both confirm fabric on a job sheet, in either order.
  The log says who confirmed first, and a second confirmation is not a duplicate.

  Scenario Outline: <first> confirms, then <second>
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the <first> confirms the fabric
    And the <second> confirms the fabric
    Then the confirmation log should show only <first> confirming
    And the fabric should read as confirmed by <first> with a time

    Examples:
      | first              | second             |
      | Production Manager | Administrator      |
      | Administrator      | Production Manager |
      | Owner              | Production Manager |

  Scenario: The log cannot be written from the request
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the Production Manager confirms the fabric while sending a made-up log
    Then the log should hold only the real confirmation

  Scenario: The log is shown on the job
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Production Manager confirms the fabric
    And I am signed in as the Administrator
    When I open the Production page for that order
    Then the job should show the fabric confirmation log naming Tunde
