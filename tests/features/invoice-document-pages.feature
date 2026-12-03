Feature: The invoice document keeps its totals together when it is cut into pages
  The downloaded PDF is a photograph cut into pages. A cut through the totals
  sliced the Balance Due box in two, so the amount read as overlapping and
  half hidden. The totals and the Balance Due box are marked to stay whole.

  Scenario Outline: The totals and Balance Due stay together on an invoice that is <state>
    When an invoice document is made that is <state>
    Then the Balance Due box should sit inside a block that is kept whole
    And the amount outstanding should appear once in that block

    Examples:
      | state          |
      | unpaid         |
      | part paid      |
