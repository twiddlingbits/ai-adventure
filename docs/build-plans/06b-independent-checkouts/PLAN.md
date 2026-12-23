# 06B · Independent checkouts and npm distribution

1. Remove the engine's catalog submodule. Let developers build, test and play the included examples from the engine alone.
2. Read the sibling `ai-adventure-catalog` clone for local previews and full regression runs. Make missing catalog data an error for explicit full runs. Leave the website's release lock intact.
3. Verify a clean engine checkout and all catalog tests. Exercise the packed CLI in a fresh project and review exactly what authors install.
4. Publish the tested archive under the personal `@twiddlingbits` scope on the public npm registry. Verify the installed package and retain the GitHub archive as an alternative.
