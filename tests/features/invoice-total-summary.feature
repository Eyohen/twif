Feature: A Total Invoice summary in the Invoices banner
  The banner shows how many invoices the chosen tab holds and what they come to,
  and follows the tab as it changes.

  Scenario Outline: The <role> sees the summary follow the tab
    Given I am signed in as the <role>
    When I open the Invoices page
    Then the Total Invoice summary should match the "All" tab
    When I choose the "Fully Paid" invoice tab
    Then the Total Invoice summary should match the "Fully Paid" tab
    When I choose the "Partial Paid" invoice tab
    Then the Total Invoice summary should match the "Partial Paid" tab
    When I choose the "Awaiting Payment" invoice tab
    Then the Total Invoice summary should match the "Awaiting Payment" tab
    And the banner should scroll sideways

    Examples:
      | role          |
      | Store Manager |
      | Owner         |
      | Administrator |

  Scenario: The Accountant sees the summary follow the tab
    Given I am signed in as the Accountant
    When I open the Invoices page
    Then the Accountant's Total Invoice summary should match the "All Invoices" tab
    When I choose the Accountant's "Fully Paid" invoice tab
    Then the Accountant's Total Invoice summary should match the "Fully Paid" tab
    When I choose the Accountant's "Partial Paid" invoice tab
    Then the Accountant's Total Invoice summary should match the "Partial Paid" tab
    And the Accountant's banner should scroll sideways
