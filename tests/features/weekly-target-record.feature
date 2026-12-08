Feature: Weekly Target Record on the tailor's log and the Tailor List
  The section is named Weekly Target Record, lists the current week with the earlier
  ones, and opens each week's finished jobs for the tailor and for the people who
  manage tailors.

  Scenario: The tailor's log has a Weekly Target Record that includes this week
    Given I am signed in as the Tailor
    When I open the My Log page
    Then the section should be titled Weekly Target Record and not Previous weeks
    And the first week listed should be this week

  Scenario Outline: The <role> opens a week's jobs from the tailor's Weekly Target Record
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Production Manager confirms the order as ready
    And I am signed in as the <role>
    When I open the Tailor List page
    And I open Segun's log
    Then the section should be titled Weekly Target Record and not Previous weeks
    When I open the details of the first weekly log
    Then the week should list that job with its customer, invoice number and completion date
    And I should still be on the Tailor List page

    Examples:
      | role               |
      | Owner              |
      | Administrator      |
      | Production Manager |

  Scenario: The Owner reads the same jobs for a named tailor as the tailor sees
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Production Manager confirms the order as ready
    When the Owner asks for Segun's jobs this week
    Then the jobs should match the ones the tailor sees themselves
    And asking without naming a tailor should find no tailor

  Scenario: The On-Time Delivery banner reflects the jobs finished on time
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Production Manager confirms the order as ready
    And I am signed in as the Tailor
    When I open the My Log page
    Then the On-Time Delivery banner should match the jobs listed
