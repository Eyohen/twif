Feature: Total Revenue is what was received, Total Invoice is what was invoiced
  The two figures are worked out separately in the Reports, and the Accountant's
  Overview shows Total Revenue among headers that scroll sideways.

  Scenario: An invoice whose payment is not yet approved raises Total Invoice but not Total Revenue
    Given the report figures for today are noted
    When an invoice of 50000 is raised with 20000 paid on it
    Then Total Invoice for today should have risen by 50000
    And Total Revenue for today should not have risen

  Scenario: A payment Accounts have approved raises Total Revenue by what was paid, not by the invoice
    Given the report figures for today are noted
    And an invoice of 50000 is raised with 20000 paid on it
    When Accounts record a further 10000 on that invoice
    Then Total Invoice for today should have risen by 50000
    And Total Revenue for today should have risen by 10000

  Scenario: Approving a fully paid invoice makes its payment revenue
    Given the report figures for today are noted
    And a fully paid invoice of 50000 is raised
    When Accounts approve that invoice
    Then Total Invoice for today should have risen by 50000
    And Total Revenue for today should have risen by 50000

  Scenario Outline: The <role> Reports show Total Invoice and Total Revenue as separate figures
    Given the report figures for this month are noted
    And I am signed in as the <role>
    When I open the Reports page
    And I show this month on the Reports page
    Then there should be a Total Invoice figure and a Total Revenue figure
    And Total Invoice should show the value invoiced this month
    And Total Revenue should show the payments received this month

    Examples:
      | role          |
      | Accountant    |
      | Owner         |
      | Administrator |

  Scenario: The Accountant's Overview shows Total Revenue among scrolling headers
    Given I am signed in as the Accountant
    Then the Overview headers should include Total Revenue
    And the Overview headers should scroll sideways

  Scenario Outline: The <role> Overview and Reports give the same figures for the same period
    Then the <role> Overview figures should match the Reports from the start of the year to today

    Examples:
      | role          |
      | Accountant    |
      | Owner         |
      | Administrator |

  Scenario: The Owner's Overview shows the same Total Invoice and Total Revenue as the Reports
    Given I am signed in as the Owner
    When I choose "This Month" on the Overview
    Then the Overview's Total Invoice and Total Revenue should match the Reports for this month
